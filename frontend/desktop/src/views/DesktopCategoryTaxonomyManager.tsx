import { MasterCategoryList } from '../../../shared/catalog/MasterCategoryList';
import { DesktopCustomSelect } from '../components/DesktopCustomSelect';
import React from 'react';
import { type ItemCategoryType } from '../constants/catalogDomainConstants';
import { Info, Package, Plus, Sparkles } from 'lucide-react';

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
  storeSlug?: string | null;
  setMasterCategoryContextTab: FlexibleSetter;
  setNewClassInput: FlexibleSetter;
  setRenameMasterModalData: FlexibleSetter;
}

export const DesktopCategoryTaxonomyManager: React.FC<DesktopCategoryTaxonomyManagerProps> = ({
  getCategoryOptionsForType,
  handleAddMasterOption,
  handleDeleteMasterOption,
  masterCategoryContextTab,
  newClassInput,
  storeSlug,
  setMasterCategoryContextTab,
  setNewClassInput,
  setRenameMasterModalData
}) => {

    const activeCategories = getCategoryOptionsForType(masterCategoryContextTab);

    const typeDefinitions: { id: ItemCategoryType; label: string; desc: string }[] = [
      { id: 'physical', label: 'Barang Fisik', desc: 'Produk ritel fisik, pakaian, fashion, elektronik, kerajinan tangan, dan perlengkapan umum' },
      { id: 'food', label: 'Kuliner & F&B', desc: 'Makanan siap santap, minuman segar, camilan, bakery, frozen food, dan katering' },
      { id: 'service', label: 'Jasa & Layanan', desc: 'Jasa konsultasi, perbaikan/servis, desain kreatif, kursus, dan pengerjaan profesional' },
      { id: 'digital', label: 'Produk Digital', desc: 'E-book, template dokumen, source code, video materi, dan lisensi aset digital' },
      { id: 'fauna', label: 'Hewan', desc: 'Hewan peliharaan, ikan hias, reptil, amfibi, burung, mamalia, dan serangga hidup' },
      { id: 'plant', label: 'Tanaman & Flora', desc: 'Tanaman hias, bunga anggrek, bibit buah, kaktus, sukulen, bonsai, dan media tanam' },
      { id: 'property', label: 'Properti & Aset', desc: 'Rumah tinggal, apartemen, tanah kavling, ruko, ruang usaha, dan villa' },
      { id: 'automotive', label: 'Otomotif', desc: 'Mobil, motor, EV, kendaraan niaga, alat berat, dan unit otomotif lainnya' }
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
        </div>
        <DesktopCustomSelect
          label="Tipe katalog"
          value={masterCategoryContextTab}
          onChange={value => { setMasterCategoryContextTab(value as ItemCategoryType); setNewClassInput(''); }}
          options={typeDefinitions.map(tab => ({
            value: tab.id, label: tab.label + ' (' + getCategoryOptionsForType(tab.id).length + ')'
          }))}
        />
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
        <MasterCategoryList
          key={`${storeSlug || 'none'}:${masterCategoryContextTab}`}
          storeSlug={storeSlug}
          kind={masterCategoryContextTab}
          device="desktop"
          revision={JSON.stringify(activeCategories)}
          onRename={name => setRenameMasterModalData({
            field: 'class', fieldLabel: 'Kategori Etalase (' + activeTypeDef.label + ')',
            oldValue: name, newValue: name
          })}
          onDelete={name => handleDeleteMasterOption('class', name)}
        />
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
