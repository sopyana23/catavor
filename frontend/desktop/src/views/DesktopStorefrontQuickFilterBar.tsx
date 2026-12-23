import React from 'react';
import { CATALOG_PRODUCT_TYPE_DEFS, type CatalogProductTypeKey, countActiveCatalogFilters } from '../../../shared/catalog/productTypePills';
import { PublicVerifiedBadge } from '../../../shared/compliance/PublicVerifiedBadge';
import { DesktopCustomSelect } from '../components/DesktopCustomSelect';
import { buildWALink } from '../constants/catalogCoreDefaults';
import { Building2, Car, FileCode, Layers, Loader, MessageCircle, Package, PawPrint, RotateCcw, Search, Sprout, Utensils, Wrench, X } from 'lucide-react';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface DesktopStorefrontQuickFilterBarProps {
  availableCategories: string[];
  availableProductTypes: any[];
  availableSubTypes: string[];
  catalogMetrics: any;
  categoryCounts: any;
  classFilter: any;
  debouncedSearch?: string;
  faunas: any[];
  filteredFaunas: any[];
  getSubtypeLabel: any;
  habitatFilter: any;
  isCatalogLoading?: boolean;
  isPublicPreviewMode: any;
  productTypeCounts: any;
  productTypeFilter: any;
  search: any;
  serverPagination: any;
  setClassFilter: FlexibleSetter;
  setHabitatFilter: FlexibleSetter;
  setProductTypeFilter: FlexibleSetter;
  setSearch: FlexibleSetter;
  setSortBy: FlexibleSetter;
  settings: any;
  showStickyQuickSearch: any;
  sortBy: any;
  stickySearchInputRef?: React.RefObject<HTMLInputElement | null>;
  storefrontWA: any;
  subTypeCounts: any;
  totalCatalogItemsCount: any;
}

export const DesktopStorefrontQuickFilterBar: React.FC<DesktopStorefrontQuickFilterBarProps> = ({
  availableCategories,
  availableProductTypes,
  availableSubTypes,
  catalogMetrics,
  categoryCounts,
  classFilter,
  debouncedSearch,
  faunas,
  filteredFaunas,
  getSubtypeLabel,
  habitatFilter,
  isCatalogLoading,
  isPublicPreviewMode,
  productTypeCounts,
  productTypeFilter,
  search,
  serverPagination,
  setClassFilter,
  setHabitatFilter,
  setProductTypeFilter,
  setSearch,
  setSortBy,
  settings,
  showStickyQuickSearch,
  sortBy,
  stickySearchInputRef,
  storefrontWA,
  subTypeCounts,
  totalCatalogItemsCount
}) => {
  return (
    ((() => {
        const activeFilterCount = countActiveCatalogFilters({
          search,
          productTypeFilter,
          classFilter,
          habitatFilter,
          sortBy,
        });
        const renderProductTypeIcon = (typeKey: CatalogProductTypeKey) => {
          switch (typeKey) {
            case 'physical': return <Package size={12} />;
            case 'food': return <Utensils size={12} />;
            case 'service': return <Wrench size={12} />;
            case 'digital': return <FileCode size={12} />;
            case 'fauna': return <PawPrint size={12} />;
            case 'plant': return <Sprout size={12} />;
            case 'property': return <Building2 size={12} />;
            case 'automotive': return <Car size={12} />;
          }
        };
        const getTypeCount = (typeKey: CatalogProductTypeKey) => (
          catalogMetrics?.by_type
            ? (productTypeCounts[typeKey] ?? 0)
            : faunas.filter(f => (f.product_type || 'physical') === typeKey).length
        );
        const visibleStickyItemCount = serverPagination.totalItems > 0 ? serverPagination.totalItems : filteredFaunas.length;
        const isQuickSearchBusy = Boolean(isCatalogLoading) || String(search || '').trim() !== String(debouncedSearch ?? search ?? '').trim();
        return (
        <aside 
          className={`desktop-sticky-quick-search-bar ${showStickyQuickSearch ? 'visible' : 'hidden'}`}
          aria-hidden={!showStickyQuickSearch || undefined}
          style={isPublicPreviewMode ? { top: '41px' } : undefined}
          aria-label="Pencarian dan Filter Cepat Melayang"
        >
          <div className="desktop-sticky-quick-search-inner">
            <div 
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', flexShrink: 0 }}
              title="Klik untuk kembali ke paling atas"
            >
              <div className="desktop-sticky-quick-logo" style={{ width: '32px', height: '32px', borderRadius: '9px', overflow: 'hidden', backgroundColor: 'var(--primary-glow)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: 'var(--primary-strong, var(--primary))', border: '1px solid var(--border-light)' }}>
                {settings.store_logo_url ? (
                  <img src={settings.store_logo_url} alt={settings.store_title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  (settings.store_title || 'C').charAt(0).toUpperCase()
                )}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem', maxWidth: '170px' }}>
                  <span style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {settings.store_title || 'Katalog'}
                  </span>
                  <PublicVerifiedBadge
                    isVerified={Boolean(settings?.is_verified || settings?.has_verified_badge)}
                    size="sm"
                  />
                </span>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                  {visibleStickyItemCount} item
                </span>
              </div>
            </div>

            <div style={{ position: 'relative', flex: '1 1 200px', minWidth: '170px', maxWidth: '300px' }}>
              {isQuickSearchBusy ? (
                <Loader size={14} className="search-icon animate-spin" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--primary-strong, var(--primary))', pointerEvents: 'none' }} aria-hidden="true" />
              ) : (
                <Search size={14} className="search-icon" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
              )}
              <input 
                ref={stickySearchInputRef}
                type="text" 
                className="search-input catavor-filter-input" 
                aria-label="Cari item katalog"
                placeholder="Cari item katalog..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ 
                  width: '100%', 
                  height: '38px',
                  padding: '0 2.1rem 0 2.35rem', 
                  borderRadius: '999px',
                  fontSize: '0.82rem',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-light)'
                }}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Hapus pencarian"
                  style={{
                    position: 'absolute',
                    right: '0.65rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'var(--bg-card-hover)',
                    border: 'none',
                    color: 'var(--text-secondary)',
                    width: '20px',
                    height: '20px',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                  title="Hapus pencarian"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <div className="desktop-sticky-filter-controls">
              {availableProductTypes.length > 1 && (
                <DesktopCustomSelect
                  value={productTypeFilter}
                  onChange={(val) => {
                    setProductTypeFilter(val);
                    setClassFilter('all');
                    setHabitatFilter('all');
                  }}
                  options={[
                    {
                      value: 'all',
                      label: 'Semua Tipe',
                      count: totalCatalogItemsCount,
                      icon: <Layers size={12} />,
                    },
                    ...CATALOG_PRODUCT_TYPE_DEFS.filter(def => availableProductTypes.includes(def.key)).map(def => ({
                      value: def.key,
                      label: def.label,
                      count: getTypeCount(def.key),
                      icon: renderProductTypeIcon(def.key),
                    }))
                  ]}
                  placeholder="Tipe"
                  ariaLabel="Filter Tipe Katalog Cepat"
                  style={{ minWidth: '142px', width: 'auto' }}
                  dropdownStyle={{ minWidth: '205px' }}
                />
              )}

              <DesktopCustomSelect
                value={classFilter}
                onChange={(val) => setClassFilter(val)}
                searchable={availableCategories.length >= 5}
                searchPlaceholder="Cari kategori..."
                options={[
                  {
                    value: 'all',
                    label: 'Semua Kategori',
                    count: productTypeFilter === 'all'
                      ? totalCatalogItemsCount
                      : (productTypeCounts[productTypeFilter] ?? 0)
                  },
                  ...availableCategories.map(cat => ({
                    value: cat,
                    label: cat,
                    count: categoryCounts[cat] ?? 0
                  }))
                ]}
                placeholder="Kategori"
                ariaLabel="Filter Kategori Cepat"
                style={{ minWidth: '150px', width: 'auto' }}
                dropdownStyle={{ minWidth: '220px' }}
              />

              {availableSubTypes.length > 0 && (
                <DesktopCustomSelect
                  value={habitatFilter}
                  onChange={(val) => setHabitatFilter(val)}
                  searchable={availableSubTypes.length >= 5}
                  searchPlaceholder="Cari subtipe..."
                  options={[
                    {
                      value: 'all',
                      label: getSubtypeLabel(productTypeFilter) || 'Semua Subtipe',
                    },
                    ...availableSubTypes.map(type => ({
                      value: type,
                      label: type,
                      count: subTypeCounts[type] ?? 0
                    }))
                  ]}
                  placeholder={getSubtypeLabel(productTypeFilter) || 'Subtipe'}
                  ariaLabel={getSubtypeLabel(productTypeFilter) || 'Filter Subtipe Cepat'}
                  style={{ minWidth: '140px', width: 'auto' }}
                  dropdownStyle={{ minWidth: '195px' }}
                />
              )}

              <DesktopCustomSelect
                value={sortBy}
                onChange={(val) => setSortBy(val as any)}
                options={[
                  { value: 'newest', label: 'Terbaru' },
                  { value: 'price_asc', label: 'Harga: Termurah' },
                  { value: 'price_desc', label: 'Harga: Tertinggi' },
                  { value: 'name_asc', label: 'Nama (A-Z)' },
                  { value: 'oldest', label: 'Terlama' },
                ]}
                placeholder="Urutan"
                ariaLabel="Urutan Produk Cepat"
                style={{ minWidth: '142px', width: 'auto' }}
                dropdownStyle={{ minWidth: '175px' }}
              />

              {activeFilterCount > 0 && (
                <button
                  type="button"
                  className="catavor-filter-control"
                  onClick={() => {
                    setSearch('');
                    setClassFilter('all');
                    setHabitatFilter('all');
                    setProductTypeFilter('all');
                    setSortBy('newest');
                  }}
                  title="Reset semua filter"
                  style={{
                    height: '38px',
                    padding: '0 0.78rem',
                    borderRadius: '8px',
                    border: '1px solid var(--primary-border, rgba(37, 99, 235, 0.28))',
                    backgroundColor: 'var(--primary-glow)',
                    color: 'var(--primary-strong, var(--primary))',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  <RotateCcw size={13} />
                  <span>Reset</span>
                </button>
              )}
            </div>

            {storefrontWA.cleanNumber && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexShrink: 0 }}>
                <a
                  href={buildWALink(storefrontWA.cleanNumber, `Halo ${settings.store_title || 'Admin'}, saya ingin bertanya mengenai katalog Anda.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary catavor-filter-apply-btn"
                  style={{
                    textDecoration: 'none',
                    height: '38px',
                    padding: '0 0.9rem',
                    fontSize: '0.8rem',
                    borderRadius: '8px',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    backgroundColor: 'var(--primary)',
                    borderColor: 'var(--primary)',
                    color: 'var(--on-primary, #ffffff)',
                    boxShadow: '0 2px 8px var(--primary-glow)'
                  }}
                >
                  <MessageCircle size={14} />
                  <span>Hubungi</span>
                </a>
              </div>
            )}
          </div>
        </aside>
        );
      })())
  );
};
