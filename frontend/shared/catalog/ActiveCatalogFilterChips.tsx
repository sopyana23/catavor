import React from 'react';
import { RotateCcw, X } from 'lucide-react';
import { CATALOG_PRODUCT_TYPE_DEFS } from './productTypePills';
import { formatSortOptionLabel } from './catalogSortOptions';

export interface ActiveCatalogFilterChipsProps {
  search: string;
  productTypeFilter: string;
  classFilter: string;
  habitatFilter: string;
  sortBy: string;
  onClearSearch: () => void;
  onClearProductType: () => void;
  onClearCategory: () => void;
  onClearSubType: () => void;
  onResetSort: () => void;
  onResetAll?: () => void;
  touchFriendly?: boolean;
}

/**
 * Interactive active-filter chip strip showing each active filter pill with 1-click removal.
 */
export const ActiveCatalogFilterChips: React.FC<ActiveCatalogFilterChipsProps> = ({
  search,
  productTypeFilter,
  classFilter,
  habitatFilter,
  sortBy,
  onClearSearch,
  onClearProductType,
  onClearCategory,
  onClearSubType,
  onResetSort,
  onResetAll,
  touchFriendly = false,
}) => {
  const chips: { key: string; label: string; onClear: () => void }[] = [];

  if (search.trim()) {
    chips.push({ key: 'search', label: `Cari: "${search.trim()}"`, onClear: onClearSearch });
  }
  if (productTypeFilter && productTypeFilter !== 'all') {
    const typeLabel = CATALOG_PRODUCT_TYPE_DEFS.find((d) => d.key === productTypeFilter)?.label || productTypeFilter;
    chips.push({ key: 'type', label: `Tipe: ${typeLabel}`, onClear: onClearProductType });
  }
  if (classFilter && classFilter !== 'all') {
    chips.push({ key: 'class', label: `Kategori: ${classFilter}`, onClear: onClearCategory });
  }
  if (habitatFilter && habitatFilter !== 'all') {
    chips.push({ key: 'habitat', label: `Subtipe: ${habitatFilter}`, onClear: onClearSubType });
  }
  if (sortBy && sortBy !== 'newest') {
    chips.push({ key: 'sort', label: `Urutan: ${formatSortOptionLabel(sortBy)}`, onClear: onResetSort });
  }

  if (chips.length === 0) return null;

  return (
    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.45rem' }}>
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          className="catavor-filter-chip"
          onClick={chip.onClear}
          title={`Hapus filter ${chip.label}`}
          aria-label={`Hapus filter ${chip.label}`}
          style={{
            minHeight: touchFriendly ? '44px' : '32px',
            padding: touchFriendly ? '0 0.85rem' : '0 0.65rem',
            borderRadius: '999px',
            backgroundColor: 'var(--primary-glow)',
            border: '1px solid var(--primary-border, rgba(37, 99, 235, 0.28))',
            color: 'var(--primary-strong, var(--primary))',
            fontSize: '0.75rem',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            cursor: 'pointer',
          }}
        >
          <span>{chip.label}</span>
          <X size={12} />
        </button>
      ))}
      {onResetAll && (
        <button
          type="button"
          className="catavor-filter-reset-btn"
          onClick={onResetAll}
          style={{
            minHeight: touchFriendly ? '44px' : '32px',
            padding: touchFriendly ? '0 0.85rem' : '0 0.65rem',
            borderRadius: '999px',
            background: 'none',
            border: 'none',
            color: 'var(--text-secondary)',
            fontSize: '0.75rem',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.3rem',
            cursor: 'pointer',
          }}
        >
          <RotateCcw size={12} />
          <span>Reset Semua</span>
        </button>
      )}
    </div>
  );
};
