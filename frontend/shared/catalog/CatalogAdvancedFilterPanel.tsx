import React, { useMemo, useState } from 'react';
import {
  Building2,
  Car,
  Check,
  FileCode,
  Layers,
  Package,
  PawPrint,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sprout,
  Utensils,
  Wrench,
  X,
} from 'lucide-react';
import { CATALOG_PRODUCT_TYPE_DEFS, type CatalogProductTypeKey } from './productTypePills';
import {
  CATALOG_SORT_OPTIONS,
  type CatalogSortOption,
} from './catalogSortOptions';

export type { CatalogSortOption };

function renderCatalogTypeVectorIcon(typeKey: CatalogProductTypeKey, size = 14) {
  switch (typeKey) {
    case 'physical':
      return <Package size={size} />;
    case 'food':
      return <Utensils size={size} />;
    case 'service':
      return <Wrench size={size} />;
    case 'digital':
      return <FileCode size={size} />;
    case 'fauna':
      return <PawPrint size={size} />;
    case 'plant':
      return <Sprout size={size} />;
    case 'property':
      return <Building2 size={size} />;
    case 'automotive':
      return <Car size={size} />;
  }
}

export interface CatalogAdvancedFilterPanelProps {
  variant: 'desktop-modal' | 'tablet-sheet';
  totalItemsCount: number;
  filteredItemsCount: number;
  availableProductTypes: string[];
  productTypeCounts: Record<string, number>;
  availableCategories: string[];
  categoryCounts: Record<string, number>;
  availableSubTypes: string[];
  subTypeCounts: Record<string, number>;
  subtypeAllLabel?: string;
  productTypeFilter: string;
  classFilter: string;
  habitatFilter: string;
  sortBy: CatalogSortOption;
  onChangeProductType: (nextType: string) => void;
  onChangeCategory: (nextCat: string) => void;
  onChangeSubType: (nextSub: string) => void;
  onChangeSortBy: (nextSort: CatalogSortOption) => void;
  onResetAll: () => void;
  onClose: () => void;
}

/**
 * Full-depth catalog filter & sort panel with quick category search, item counters,
 * product types, subtypes, and sort radio options — shared across Desktop modal
 * and Tablet slide-over sheet for full Mobile feature parity.
 */
export const CatalogAdvancedFilterPanel: React.FC<CatalogAdvancedFilterPanelProps> = ({
  variant,
  totalItemsCount,
  filteredItemsCount,
  availableProductTypes,
  productTypeCounts,
  availableCategories,
  categoryCounts,
  availableSubTypes,
  subTypeCounts,
  subtypeAllLabel = 'Semua Subtipe',
  productTypeFilter,
  classFilter,
  habitatFilter,
  sortBy,
  onChangeProductType,
  onChangeCategory,
  onChangeSubType,
  onChangeSortBy,
  onResetAll,
  onClose,
}) => {
  const [categoryQuery, setCategoryQuery] = useState('');
  const isDesktopModal = variant === 'desktop-modal';
  const showQuickCategorySearch = availableCategories.length > 4;

  const filteredCategories = useMemo(() => {
    const q = categoryQuery.trim().toLowerCase();
    if (!q) return availableCategories;
    return availableCategories.filter((cat) => cat.toLowerCase().includes(q));
  }, [availableCategories, categoryQuery]);

  const scopedTotalCount =
    productTypeFilter === 'all'
      ? totalItemsCount
      : (productTypeCounts[productTypeFilter] ?? totalItemsCount);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: isDesktopModal ? '1.1rem 1.4rem' : '1rem 1.25rem',
          borderBottom: '1px solid var(--border-light, #e2e8f0)',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '0.6rem',
              backgroundColor: 'var(--primary-glow)',
              color: 'var(--primary-strong, var(--primary))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <SlidersHorizontal size={18} />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              Filter &amp; Urutkan Item
            </h3>
            <p style={{ margin: '0.12rem 0 0 0', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
              {filteredItemsCount} item sesuai filter saat ini
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup panel filter"
          style={{
            minWidth: '44px',
            minHeight: '44px',
            borderRadius: '0.6rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card-hover, #f8fafc)',
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <X size={18} />
        </button>
      </div>

      {/* Body */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          padding: isDesktopModal ? '1.25rem 1.4rem' : '1.1rem 1.25rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.25rem',
        }}
      >
        {/* Tipe Produk (if hybrid store) */}
        {availableProductTypes.length > 1 && (
          <div>
            <span
              style={{
                display: 'block',
                fontSize: '0.75rem',
                fontWeight: 800,
                color: 'var(--text-muted)',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                marginBottom: '0.55rem',
              }}
            >
              Tipe Katalog
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
              <button
                type="button"
                className="catavor-filter-chip"
                aria-pressed={productTypeFilter === 'all'}
                onClick={() => onChangeProductType('all')}
                style={{
                  minHeight: isDesktopModal ? '40px' : '44px',
                  padding: '0 0.85rem',
                  borderRadius: '999px',
                  border: productTypeFilter === 'all' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                  backgroundColor: productTypeFilter === 'all' ? 'var(--primary)' : 'var(--bg-deep)',
                  color: productTypeFilter === 'all' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <Layers size={14} />
                <span>Semua ({totalItemsCount})</span>
              </button>
              {CATALOG_PRODUCT_TYPE_DEFS.filter((def) => availableProductTypes.includes(def.key)).map((def) => {
                const isSelected = productTypeFilter === def.key;
                return (
                  <button
                    key={def.key}
                    type="button"
                    className="catavor-filter-chip"
                    aria-pressed={isSelected}
                    onClick={() => onChangeProductType(def.key)}
                    style={{
                      minHeight: isDesktopModal ? '40px' : '44px',
                      padding: '0 0.85rem',
                      borderRadius: '999px',
                      border: isSelected ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                      backgroundColor: isSelected ? 'var(--primary)' : 'var(--bg-deep)',
                      color: isSelected ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                    }}
                  >
                    {renderCatalogTypeVectorIcon(def.key)}
                    <span>
                      {def.label} ({productTypeCounts[def.key] ?? 0})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Responsive 2-column grid on desktop modal, single column on tablet side sheet */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: isDesktopModal ? 'minmax(230px, 0.92fr) minmax(0, 1.25fr)' : '1fr',
            gap: '1.25rem',
            alignItems: 'start',
          }}
        >
          {/* Sort By + Optional SubType */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            <div>
              <span
                style={{
                  display: 'block',
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  color: 'var(--text-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  marginBottom: '0.55rem',
                }}
              >
                Urutkan Berdasarkan
              </span>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: isDesktopModal ? '1fr' : 'repeat(2, minmax(0, 1fr))',
                  gap: '0.45rem',
                }}
              >
                {CATALOG_SORT_OPTIONS.map((opt) => {
                  const isSelected = sortBy === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      className="catavor-filter-option"
                      aria-pressed={isSelected}
                      onClick={() => onChangeSortBy(opt.key)}
                      style={{
                        minHeight: '44px',
                        padding: '0.5rem 0.8rem',
                        borderRadius: '0.65rem',
                        border: isSelected ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                        backgroundColor: isSelected ? 'var(--primary-glow)' : 'var(--bg-deep)',
                        color: isSelected ? 'var(--primary-strong, var(--primary))' : 'var(--text-primary)',
                        fontSize: '0.8rem',
                        fontWeight: isSelected ? 800 : 600,
                        textAlign: 'left',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.4rem',
                        cursor: 'pointer',
                      }}
                    >
                      <span>{opt.label}</span>
                      {isSelected && <Check size={14} strokeWidth={2.75} style={{ flexShrink: 0 }} />}
                    </button>
                  );
                })}
              </div>
            </div>

            {availableSubTypes.length > 0 && (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <span
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 800,
                      color: 'var(--text-muted)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                    }}
                  >
                    Subtipe ({availableSubTypes.length})
                  </span>
                  {habitatFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => onChangeSubType('all')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--primary-strong, var(--primary))',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        minHeight: isDesktopModal ? '32px' : '44px',
                        padding: '0 0.4rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                      }}
                    >
                      Pilih Semua
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                  <button
                    type="button"
                    className="catavor-filter-chip"
                    aria-pressed={habitatFilter === 'all'}
                    onClick={() => onChangeSubType('all')}
                    style={{
                      minHeight: isDesktopModal ? '40px' : '44px',
                      padding: '0 0.8rem',
                      borderRadius: '0.6rem',
                      border: habitatFilter === 'all' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                      backgroundColor: habitatFilter === 'all' ? 'var(--primary-glow)' : 'var(--bg-deep)',
                      color: habitatFilter === 'all' ? 'var(--primary-strong, var(--primary))' : 'var(--text-secondary)',
                      fontSize: '0.78rem',
                      fontWeight: habitatFilter === 'all' ? 800 : 600,
                      cursor: 'pointer',
                    }}
                  >
                    {subtypeAllLabel}
                  </button>
                  {availableSubTypes.map((sub) => {
                    const isSelected = habitatFilter === sub;
                    return (
                      <button
                        key={sub}
                        type="button"
                        className="catavor-filter-chip"
                        aria-pressed={isSelected}
                        onClick={() => onChangeSubType(sub)}
                        style={{
                          minHeight: isDesktopModal ? '40px' : '44px',
                          padding: '0 0.8rem',
                          borderRadius: '0.6rem',
                          border: isSelected ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: isSelected ? 'var(--primary-glow)' : 'var(--bg-deep)',
                          color: isSelected ? 'var(--primary-strong, var(--primary))' : 'var(--text-secondary)',
                          fontSize: '0.78rem',
                          fontWeight: isSelected ? 800 : 600,
                          cursor: 'pointer',
                        }}
                      >
                        {sub} ({subTypeCounts[sub] ?? 0})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Kategori Item with quick search + isolated scroll */}
          <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  color: 'var(--text-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                }}
              >
                Kategori Item ({availableCategories.length})
              </span>
              {classFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => onChangeCategory('all')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--primary-strong, var(--primary))',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    minHeight: isDesktopModal ? '32px' : '44px',
                    padding: '0 0.4rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                  }}
                >
                  Pilih Semua
                </button>
              )}
            </div>

            {showQuickCategorySearch && (
              <div style={{ position: 'relative', marginBottom: '0.55rem' }}>
                <Search
                  size={14}
                  style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }}
                />
                <input
                  type="text"
                  className="catavor-filter-input"
                  aria-label="Cari kategori cepat"
                  placeholder="Cari kategori cepat..."
                  value={categoryQuery}
                  onChange={(e) => setCategoryQuery(e.target.value)}
                  style={{
                    width: '100%',
                    minHeight: isDesktopModal ? '42px' : '44px',
                    padding: isDesktopModal ? '0 2.1rem 0 2.2rem' : '0 2.9rem 0 2.2rem',
                    borderRadius: '0.6rem',
                    border: '1px solid var(--border-light)',
                    backgroundColor: 'var(--bg-deep)',
                    color: 'var(--text-primary)',
                    fontSize: '0.82rem',
                    boxSizing: 'border-box',
                  }}
                />
                {categoryQuery && (
                  <button
                    type="button"
                    onClick={() => setCategoryQuery('')}
                    aria-label="Hapus pencarian kategori"
                    style={{
                      position: 'absolute',
                      right: isDesktopModal ? '0.45rem' : '0.1rem',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      minWidth: isDesktopModal ? '28px' : '44px',
                      minHeight: isDesktopModal ? '28px' : '44px',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            )}

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.4rem',
                maxHeight: isDesktopModal ? '300px' : '290px',
                overflowY: 'auto',
                paddingRight: '0.2rem',
              }}
            >
              <button
                type="button"
                className="catavor-filter-option"
                aria-pressed={classFilter === 'all'}
                onClick={() => onChangeCategory('all')}
                style={{
                  minHeight: '44px',
                  padding: '0.5rem 0.8rem',
                  borderRadius: '0.65rem',
                  border: classFilter === 'all' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                  backgroundColor: classFilter === 'all' ? 'var(--primary-glow)' : 'var(--bg-deep)',
                  color: 'var(--text-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: '0.82rem', fontWeight: classFilter === 'all' ? 800 : 600 }}>
                  Semua Kategori
                </span>
                <span
                  style={{
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    color: classFilter === 'all' ? 'var(--primary-strong, var(--primary))' : 'var(--text-secondary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                  }}
                >
                  {scopedTotalCount} item
                  {classFilter === 'all' && <Check size={14} strokeWidth={2.75} />}
                </span>
              </button>

              {filteredCategories.map((cat) => {
                const isSelected = classFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    className="catavor-filter-option"
                    aria-pressed={isSelected}
                    onClick={() => onChangeCategory(cat)}
                    style={{
                      minHeight: '44px',
                      padding: '0.5rem 0.8rem',
                      borderRadius: '0.65rem',
                      border: isSelected ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                      backgroundColor: isSelected ? 'var(--primary-glow)' : 'var(--bg-deep)',
                      color: 'var(--text-primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <span style={{ fontSize: '0.82rem', fontWeight: isSelected ? 800 : 600 }}>
                      {cat}
                    </span>
                    <span
                      style={{
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        color: isSelected ? 'var(--primary-strong, var(--primary))' : 'var(--text-secondary)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        flexShrink: 0,
                      }}
                    >
                      {categoryCounts[cat] ?? 0} item
                      {isSelected && <Check size={14} strokeWidth={2.75} />}
                    </span>
                  </button>
                );
              })}

              {filteredCategories.length === 0 && (
                <div style={{ padding: '1rem', textAlign: 'center', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Kategori "{categoryQuery}" tidak ditemukan.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div
        style={{
          padding: isDesktopModal ? '0.9rem 1.4rem' : '0.9rem 1.25rem',
          borderTop: '1px solid var(--border-light, #e2e8f0)',
          backgroundColor: 'var(--bg-card)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: '0.65rem',
          flexShrink: 0,
        }}
      >
        <button
          type="button"
          className="catavor-filter-control"
          onClick={onResetAll}
          style={{
            minHeight: '44px',
            padding: '0 1rem',
            borderRadius: '0.65rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card-hover, #f8fafc)',
            color: 'var(--text-primary)',
            fontSize: '0.82rem',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            cursor: 'pointer',
          }}
        >
          <RotateCcw size={14} />
          <span>Reset</span>
        </button>

        <button
          type="button"
          className="catavor-filter-apply-btn"
          onClick={onClose}
          style={{
            minHeight: '44px',
            padding: '0 1.25rem',
            borderRadius: '0.65rem',
            border: 'none',
            backgroundColor: 'var(--primary)',
            color: 'var(--on-primary, #ffffff)',
            fontSize: '0.84rem',
            fontWeight: 700,
            cursor: 'pointer',
            boxShadow: '0 4px 12px var(--primary-glow)',
          }}
        >
          Terapkan ({filteredItemsCount} Item)
        </button>
      </div>
    </div>
  );
};
