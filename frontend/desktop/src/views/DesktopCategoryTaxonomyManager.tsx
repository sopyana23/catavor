import React from 'react';
import { DEFAULT_MASTER_CATEGORIES, type ItemCategoryType } from '../constants/catalogDomainConstants';
import { Edit3, Info, Lock, Package, Plus, Sparkles, Tag, Trash2 } from 'lucide-react';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface DesktopCategoryTaxonomyManagerProps {
  catalogMetrics: any;
  faunas: any[];
  getCategoryOptionsForType: (type?: any) => string[];
  handleAddMasterOption: (field: any, val: string, setter?: any) => any;
  handleDeleteMasterOption: (field: any, val: string) => any;
  masterCategoryContextTab: ItemCategoryType;
  newClassInput: any;
  setMasterCategoryContextTab: FlexibleSetter;
  setNewClassInput: FlexibleSetter;
  setRenameMasterModalData: FlexibleSetter;
}

export const DesktopCategoryTaxonomyManager: React.FC<DesktopCategoryTaxonomyManagerProps> = ({
  catalogMetrics,
  faunas,
  getCategoryOptionsForType,
  handleAddMasterOption,
  handleDeleteMasterOption,
  masterCategoryContextTab,
  newClassInput,
  setMasterCategoryContextTab,
  setNewClassInput,
  setRenameMasterModalData
}) => {

    const activeCategories = getCategoryOptionsForType(masterCategoryContextTab);
    const defaultList = DEFAULT_MASTER_CATEGORIES[masterCategoryContextTab] || [];
    const systemCategories = activeCategories.filter(c => defaultList.includes(c));
    const customCategories = activeCategories.filter(c => !defaultList.includes(c));
    const defaultCount = systemCategories.length;
    const customCount = customCategories.length;

    const typeDefinitions: { id: ItemCategoryType; label: string; desc: string }[] = [
      { id: 'physical', label: 'Barang Fisik', desc: 'Produk ritel fisik, pakaian, fashion, elektronik, kerajinan tangan, dan perlengkapan umum' },
      { id: 'food', label: 'Kuliner & F&B', desc: 'Makanan siap santap, minuman segar, camilan, bakery, frozen food, dan katering' },
      { id: 'service', label: 'Jasa & Layanan', desc: 'Jasa konsultasi, perbaikan/servis, desain kreatif, kursus, dan pengerjaan profesional' },
      { id: 'digital', label: 'Produk Digital', desc: 'E-book, template dokumen, source code, video materi, dan lisensi aset digital' },
      { id: 'fauna', label: 'Hewan', desc: 'Hewan peliharaan, ikan hias, reptil, amfibi, burung, mamalia, dan serangga hidup' },
      { id: 'plant', label: 'Tanaman & Flora', desc: 'Tanaman hias, bunga anggrek, bibit buah, kaktus, sukulen, bonsai, dan media tanam' },
      { id: 'property', label: 'Properti & Aset', desc: 'Rumah tinggal, apartemen, tanah kavling, ruko, ruang usaha, dan villa' }
    ];
    const activeTypeDef = typeDefinitions.find(t => t.id === masterCategoryContextTab) || typeDefinitions[0];

    return (
      <div style={{
        padding: '1.5rem',
        borderRadius: '0.85rem',
        backgroundColor: 'var(--bg-card)',
        border: '1px solid var(--border-light)',
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.1rem', paddingBottom: '1rem', borderBottom: '1px solid var(--border-light)', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
            <div style={{ width: '38px', height: '38px', borderRadius: '0.72rem', backgroundColor: 'var(--primary-glow)', border: '1px solid var(--border-hover, var(--border-light))', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Package size={18} />
            </div>
            <div>
              <h1 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
                Master Kategori Etalase
              </h1>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0.18rem 0 0 0' }}>
                Kelola kategori standar dan kategori kustom per tipe katalog bisnis Anda.
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.74rem', fontWeight: 700, padding: '0.25rem 0.6rem', borderRadius: '4px', backgroundColor: 'var(--bg-deep)', color: 'var(--text-secondary)', border: '1px solid var(--border-light)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <Lock size={11} strokeWidth={2.2} /> {defaultCount} Standar Terkunci
            </span>
            {customCount > 0 && (
              <span style={{ fontSize: '0.74rem', fontWeight: 700, padding: '0.25rem 0.6rem', borderRadius: '4px', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)' }}>
                {customCount} Kustom
              </span>
            )}
            <span style={{ fontSize: '0.74rem', fontWeight: 800, padding: '0.25rem 0.65rem', borderRadius: '4px', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)' }}>
              Total {activeCategories.length} Kategori
            </span>
          </div>
        </div>

        {/* Context Switcher Pills */}
        <div style={{ display: 'flex', gap: '0.45rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
          {typeDefinitions.map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMasterCategoryContextTab(tab.id)}
              style={{
                padding: '0.42rem 0.8rem',
                borderRadius: '0.5rem',
                fontSize: '0.78rem',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                border: masterCategoryContextTab === tab.id ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                backgroundColor: masterCategoryContextTab === tab.id ? 'var(--primary)' : 'var(--bg-card)',
                color: masterCategoryContextTab === tab.id ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                cursor: 'pointer',
                boxShadow: 'none',
                transition: 'background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease'
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Active Type Description */}
        <div style={{
          padding: '0.65rem 0.95rem',
          borderRadius: '0.55rem',
          backgroundColor: 'rgba(16, 185, 129, 0.05)',
          border: '1px solid rgba(16, 185, 129, 0.15)',
          marginBottom: '1.25rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          fontSize: '0.78rem',
          color: 'var(--text-secondary)'
        }}>
          <Sparkles size={14} style={{ color: 'var(--primary)', flexShrink: 0 }} />
          <span><strong style={{ color: 'var(--text-primary)' }}>{activeTypeDef.label}:</strong> {activeTypeDef.desc}</span>
        </div>

        {/* Categories 2-Column Side-by-Side Layout (Standard vs Custom + Add Form) */}
        <div className="desktop-taxonomy-split" style={{ marginBottom: '1.15rem' }}>
          
          {/* 1. Kategori Standar Sistem (Tags) */}
          <div style={{
            padding: '1rem 1.15rem',
            borderRadius: '0.75rem',
            backgroundColor: 'var(--bg-deep)',
            border: '1px solid var(--border-light)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Lock size={12} strokeWidth={2.2} style={{ color: 'var(--text-muted)' }} /> Kategori Standar Sistem
                </span>
                <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.12rem 0.45rem', borderRadius: '4px', backgroundColor: 'var(--bg-card)', color: 'var(--text-muted)', border: '1px solid var(--border-light)' }}>
                  {defaultCount}
                </span>
              </div>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                Bawaan sistem terstandarisasi (terkunci)
              </span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              {systemCategories.map((c) => {
                const count = Number(catalogMetrics?.categories_by_type?.[masterCategoryContextTab]?.[c] ?? faunas.filter(f => (f.product_type || 'physical') === masterCategoryContextTab && f.class === c).length);
                return (
                  <div
                    key={c}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.35rem 0.75rem',
                      borderRadius: '0.5rem',
                      backgroundColor: 'var(--bg-card)',
                      border: '1px solid var(--border-light)',
                      fontSize: '0.8rem',
                      color: 'var(--text-primary)',
                      boxShadow: 'none',
                      transition: 'border-color 0.15s ease'
                    }}
                    title="Kategori bawaan standar sistem yang terkunci demi konsistensi data"
                  >
                    <Lock size={11} strokeWidth={2.2} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                    <span style={{ fontWeight: 500 }}>{c}</span>
                    {count > 0 && (
                      <span style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '0.1rem 0.45rem',
                        borderRadius: '999px',
                        backgroundColor: 'var(--bg-deep)',
                        color: 'var(--text-secondary)',
                        border: '1px solid var(--border-light)'
                      }}>
                        {count} item
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2. Kategori Kustom Merchant (Tags) */}
          <div style={{
            padding: '1rem 1.15rem',
            borderRadius: '0.75rem',
            backgroundColor: customCategories.length > 0 ? 'rgba(16, 185, 129, 0.02)' : 'var(--bg-deep)',
            border: customCategories.length > 0 ? '1px solid rgba(16, 185, 129, 0.2)' : '1px solid var(--border-light)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Tag size={13} style={{ color: 'var(--primary)' }} /> Kategori Kustom Anda
                </span>
                <span style={{ fontSize: '0.72rem', fontWeight: 800, padding: '0.12rem 0.55rem', borderRadius: '4px', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)' }}>
                  {customCount}
                </span>
              </div>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                Dapat diubah nama atau dihapus kapan saja
              </span>
            </div>

            {customCategories.length === 0 ? (
              <div style={{
                padding: '0.85rem 1rem',
                borderRadius: '0.55rem',
                backgroundColor: 'var(--bg-card)',
                border: '1px dashed var(--border-light)',
                fontSize: '0.78rem',
                color: 'var(--text-muted)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}>
                <Tag size={13} style={{ opacity: 0.5 }} />
                <span>Belum ada kategori kustom untuk <strong>{activeTypeDef.label}</strong>. Tambahkan melalui kolom formulir di bawah.</span>
              </div>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                {customCategories.map((c) => {
                  const count = Number(catalogMetrics?.categories_by_type?.[masterCategoryContextTab]?.[c] ?? faunas.filter(f => (f.product_type || 'physical') === masterCategoryContextTab && f.class === c).length);
                  return (
                    <div
                      key={c}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        padding: '0.32rem 0.45rem 0.32rem 0.75rem',
                        borderRadius: '0.5rem',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid rgba(16, 185, 129, 0.28)',
                        fontSize: '0.8rem',
                        color: 'var(--text-primary)',
                        boxShadow: 'none',
                        transition: 'border-color 0.15s ease'
                      }}
                    >
                      <Tag size={12} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                      <span style={{ fontWeight: 600 }}>{c}</span>
                      {count > 0 && (
                        <span style={{
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          padding: '0.1rem 0.45rem',
                          borderRadius: '999px',
                          backgroundColor: 'var(--primary-glow)',
                          color: 'var(--primary)'
                        }}>
                          {count} item
                        </span>
                      )}
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', marginLeft: '0.25rem', paddingLeft: '0.35rem', borderLeft: '1px solid rgba(16, 185, 129, 0.25)' }}>
                        <button
                          type="button"
                          onClick={() => setRenameMasterModalData({ field: 'class', fieldLabel: `Kategori Etalase (${activeTypeDef.label})`, oldValue: c, newValue: c })}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: '22px',
                            height: '22px',
                            borderRadius: '4px',
                            border: '1px solid var(--border-light)',
                            backgroundColor: 'transparent',
                            color: 'var(--text-secondary)',
                            cursor: 'pointer',
                            boxShadow: 'none',
                            transition: 'color 0.15s ease, border-color 0.15s ease'
                          }}
                          title={`Ubah nama kategori "${c}"`}
                        >
                          <Edit3 size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMasterOption('class', c)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: '22px',
                            height: '22px',
                            borderRadius: '4px',
                            border: '1px solid rgba(239, 68, 68, 0.25)',
                            backgroundColor: 'rgba(239, 68, 68, 0.06)',
                            color: 'var(--status-danger-text, #b91c1c)',
                            cursor: 'pointer',
                            boxShadow: 'none',
                            transition: 'all 0.15s ease'
                          }}
                          title={`Hapus kategori "${c}"`}
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Add Custom Category Form (Embedded Directly inside Custom Column for Balanced Width) */}
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginTop: '0.95rem', paddingTop: '0.9rem', borderTop: '1px solid var(--border-light)' }}>
              <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                <input 
                  type="text" 
                  className="form-input" 
                  aria-label={`Tambah kategori ${activeTypeDef.label} kustom baru`}
                  placeholder={`Tambah kategori ${activeTypeDef.label} baru...`}
                  value={newClassInput}
                  onChange={(e) => setNewClassInput(e.target.value)}
                  style={{ width: '100%', height: '38px', fontSize: '0.82rem', paddingLeft: '2.15rem', boxShadow: 'none', boxSizing: 'border-box' }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddMasterOption('class', newClassInput, setNewClassInput);
                    }
                  }}
                />
                <Plus size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
              </div>
              <button 
                type="button" 
                className="btn-primary" 
                style={{ padding: '0 1rem', fontSize: '0.8rem', height: '38px', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', whiteSpace: 'nowrap', borderRadius: '0.5rem', boxShadow: 'none', flexShrink: 0 }}
                onClick={() => handleAddMasterOption('class', newClassInput, setNewClassInput)}
              >
                <Plus size={14} /> Tambah
              </button>
            </div>
          </div>

        </div>

        {/* Subtle Best Practice Callout */}
        <div style={{
          marginTop: '1.25rem',
          padding: '0.8rem 1.1rem',
          borderRadius: '0.65rem',
          backgroundColor: 'var(--bg-deep)',
          border: '1px solid var(--border-light)',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '0.75rem',
          boxShadow: 'none'
        }}>
          <Info size={16} style={{ color: 'var(--primary)', flexShrink: 0, marginTop: '2px' }} />
          <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            <strong style={{ color: 'var(--text-primary)' }}>Standar Taksonomi Modern:</strong> Master Data katalog difokuskan penuh pada <strong style={{ color: 'var(--text-primary)' }}>Kategori Etalase</strong> di atas. Bidang operasional seperti <strong style={{ color: 'var(--text-primary)' }}>Status Ketersediaan</strong> (<em>Tersedia, Pre-Order, Koleksi, Habis</em>) dan <strong style={{ color: 'var(--text-primary)' }}>Ketentuan Pengiriman</strong> telah distandarisasi langsung pada formulir produk dan filter pencarian katalog.
          </div>
        </div>
      </div>
    );
  
};
