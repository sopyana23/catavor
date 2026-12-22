import { MasterCategoryList } from '../../../../shared/catalog/MasterCategoryList';
import { TabletCustomSelect } from '../../components/TabletCustomSelect';
import React from 'react';
import { MASTER_CATEGORY_DEFINITIONS } from '../../utils/tabletMerchantAdminHelpers';
import type { ItemCategoryType } from '../../utils/tabletMerchantAdminHelpers';
import { Info, Package, Plus, Sparkles } from 'lucide-react';

export interface TabletMerchantCategoriesViewProps {
  getCategoryOptionsForType: any;
  handleAddMasterOption: any;
  handleOpenDeleteMasterOption: any;
  isNarrowScreen: any;
  isNavExpanded: any;
  masterCategoryContextTab: ItemCategoryType;
  newCustomCategoryInput: any;
  products: any;
  saving: any;
  storeSlug?: string | null;
  setMasterCategoryContextTab: any;
  setNewCustomCategoryInput: any;
  setRenameMasterModalData: any;
}

export const TabletMerchantCategoriesView: React.FC<TabletMerchantCategoriesViewProps> = ({
  getCategoryOptionsForType,
  handleAddMasterOption,
  handleOpenDeleteMasterOption,
  isNarrowScreen,
  isNavExpanded,
  masterCategoryContextTab,
  newCustomCategoryInput,
  saving,
  storeSlug,
  setMasterCategoryContextTab,
  setNewCustomCategoryInput,
  setRenameMasterModalData,
}) => {
  return (
    (() => {
          const activeCategories = getCategoryOptionsForType(masterCategoryContextTab);
          const activeTypeDef = MASTER_CATEGORY_DEFINITIONS.find(t => t.id === masterCategoryContextTab) || MASTER_CATEGORY_DEFINITIONS[0];
          const ActiveTypeIcon = activeTypeDef.icon;

          return (
            <div style={{
              flex: 1,
              minHeight: 0,
              height: '100%',
              overflowY: 'auto',
              overflowX: 'hidden',
              WebkitOverflowScrolling: 'touch',
              overscrollBehavior: 'contain',
              width: '100%',
              boxSizing: 'border-box'
            }}>
              <div style={{
                padding: isNarrowScreen || isNavExpanded ? '1rem 1.15rem 5rem 1.15rem' : '1.5rem 2rem 5rem 2rem',
                maxWidth: '1040px',
                margin: '0 auto',
                width: '100%',
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                gap: '1.25rem',
                transition: 'padding 0.2s cubic-bezier(0.4, 0, 0.2, 1)'
              }}>
              {/* 1. Header & Stats Card */}
              <div style={{
                padding: '1.25rem 1.5rem',
                borderRadius: '0.85rem',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-light)',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                flexWrap: 'wrap',
                gap: '0.85rem'
              }}>
                <div style={{ minWidth: '240px', flex: 1 }}>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Package size={22} style={{ color: 'var(--primary)' }} />
                    Master Kategori Etalase
                  </h2>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '0.35rem 0 0 0', lineHeight: 1.45 }}>
                    Pilih spesialisasi katalog di bawah untuk mengelola taksonomi etalase toko Anda secara instan tanpa berpindah halaman.
                  </p>
                </div>
              </div>
              <TabletCustomSelect
                label="Tipe katalog"
                value={masterCategoryContextTab}
                onChange={value => { setMasterCategoryContextTab(value as ItemCategoryType); setNewCustomCategoryInput(''); }}
                options={MASTER_CATEGORY_DEFINITIONS.map(tab => ({
                  value: tab.id, label: tab.label + ' (' + getCategoryOptionsForType(tab.id).length + ')'
                }))}
              />
              {/* 3. Active Type Description Banner */}
              <div style={{
                padding: '0.85rem 1.15rem',
                borderRadius: '0.75rem',
                backgroundColor: 'var(--primary-glow)',
                border: '1px solid var(--border-light)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                fontSize: '0.82rem',
                color: 'var(--text-secondary)',
                lineHeight: 1.45
              }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '0.5rem',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-light)',
                  color: activeTypeDef.color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <ActiveTypeIcon size={19} />
                </div>
                <div>
                  <strong style={{ color: 'var(--text-primary)', marginRight: '0.35rem' }}>{activeTypeDef.label}:</strong>
                  <span>{activeTypeDef.desc}</span>
                </div>
              </div>

              {/* 6. Section 3: Add Custom Category Form */}
              <div style={{
                padding: '1.25rem',
                borderRadius: '0.85rem',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-light)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem'
              }}>
                <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Tambah Kategori Kustom Baru ({activeTypeDef.label})
                </div>
                <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
                    <input
                      type="text"
                      aria-label={`Nama kategori baru untuk ${activeTypeDef.label}`}
                      placeholder={`Ketik nama kategori baru untuk ${activeTypeDef.label}... (tekan Enter untuk menyimpan)`}
                      value={newCustomCategoryInput}
                      onChange={(e) => setNewCustomCategoryInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddMasterOption(newCustomCategoryInput, masterCategoryContextTab, setNewCustomCategoryInput);
                        }
                      }}
                      style={{
                        width: '100%',
                        minHeight: '44px',
                        padding: '0.55rem 0.85rem 0.55rem 2.25rem',
                        borderRadius: '0.65rem',
                        backgroundColor: 'var(--bg-deep)',
                        border: '1px solid var(--border-light)',
                        color: 'var(--text-primary)',
                        fontSize: '0.88rem',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                    <Plus size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  </div>
                  <button
                    type="button"
                    disabled={saving || !newCustomCategoryInput.trim()}
                    onClick={() => handleAddMasterOption(newCustomCategoryInput, masterCategoryContextTab, setNewCustomCategoryInput)}
                    style={{
                      minHeight: '44px',
                      padding: '0 1.25rem',
                      borderRadius: '0.65rem',
                      backgroundColor: 'var(--primary)',
                      color: '#ffffff',
                      border: 'none',
                      fontWeight: 700,
                      fontSize: '0.84rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      cursor: saving || !newCustomCategoryInput.trim() ? 'not-allowed' : 'pointer',
                      opacity: saving || !newCustomCategoryInput.trim() ? 0.6 : 1,
                      whiteSpace: 'nowrap'
                    }}
                  >
                    <Plus size={16} />
                    <span>Tambah Kategori</span>
                  </button>
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Sparkles size={13} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                  <span>Kategori yang Anda tambahkan di sini akan langsung tersedia di formulir input produk <strong>{activeTypeDef.label}</strong>.</span>
                </div>
              </div>
              <MasterCategoryList
                key={`${storeSlug || 'none'}:${masterCategoryContextTab}`}
                storeSlug={storeSlug}
                kind={masterCategoryContextTab}
                device="tablet"
                revision={JSON.stringify(activeCategories)}
                onRename={name => setRenameMasterModalData({
                  field: 'class', fieldLabel: 'Kategori (' + activeTypeDef.label + ')',
                  oldValue: name, newValue: name, productType: masterCategoryContextTab
                })}
                onDelete={name => handleOpenDeleteMasterOption(name, masterCategoryContextTab)}
              />

              {/* 7. Subtle Best Practice Callout */}
              <div style={{
                padding: '0.9rem 1.15rem',
                borderRadius: '0.75rem',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-light)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.75rem'
              }}>
                <Info size={17} style={{ color: 'var(--primary)', flexShrink: 0, marginTop: '2px' }} />
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  <strong style={{ color: 'var(--text-primary)' }}>Standar Taksonomi Modern:</strong> Master Data katalog difokuskan penuh pada <strong style={{ color: 'var(--text-primary)' }}>Kategori Etalase</strong> di atas. Bidang operasional seperti <strong style={{ color: 'var(--text-primary)' }}>Status Ketersediaan</strong> (<em>Tersedia, Pre-Order, Koleksi, Habis</em>) dan <strong style={{ color: 'var(--text-primary)' }}>Ketentuan Pengiriman</strong> telah distandarisasi langsung pada formulir produk dan filter pencarian katalog.
                </div>
              </div>
              </div>
            </div>
          );
        })()
  );
};

export default TabletMerchantCategoriesView;
