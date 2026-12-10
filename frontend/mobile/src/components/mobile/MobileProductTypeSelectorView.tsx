import { smartBack } from '../../utils/navigation';
import { ChevronLeft, Sparkles, Package, Layers, ChevronRight, Utensils, FileCode, Wrench, Sprout, PawPrint, Building2 } from 'lucide-react';
import React from 'react';

export interface MobileProductTypeSelectorViewProps {
  ctx: Record<string, any>;
}

export const MobileProductTypeSelectorView: React.FC<MobileProductTypeSelectorViewProps> = ({ ctx }) => {
  const {
    handleExitProductTypeSelector,
    handleSelectProductType,
  } = ctx;
  return (
    (
        /* ==========================================================
           MOBILE FULL-PAGE PRODUCT TYPE SELECTOR (STEP 1 INPUT DATA)
           ========================================================== */
        <div
          key="mobile-product-type-selector"
          className="ambient-glow-bg"
          style={{
            height: '100dvh',
            maxHeight: '100dvh',
            display: 'flex',
            flexDirection: 'column',
            backgroundColor: 'var(--bg-deep)',
            overflow: 'hidden',
            width: '100%',
            maxWidth: '100vw',
            boxSizing: 'border-box'
          }}
        >
          {/* Pinned Header Bar */}
          <div style={{
            flexShrink: 0,
            zIndex: 50,
            backgroundColor: 'var(--header-bg)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            borderBottom: '1px solid var(--border-light)',
            padding: '0.75rem 1rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.25)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0, flex: 1 }}>
              <button
                type="button"
                onClick={() => smartBack(handleExitProductTypeSelector)}
                className="btn-back-circle"
                aria-label="Kembali"
                title="Kembali"
                style={{ minWidth: '44px', minHeight: '44px', flexShrink: 0 }}
              >
                <ChevronLeft size={20} />
              </button>
              <div style={{ minWidth: 0 }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, lineHeight: 1.2 }}>
                  Pilih Tipe Item Katalog
                </h3>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 600, display: 'block' }}>
                  Step 1 dari 2: Kategori Item Katalog
                </span>
              </div>
            </div>
          </div>

          {/* Dedicated Scrollable Body Container (isolated from body lock) */}
          <div style={{
            flex: '1 1 auto',
            minHeight: 0,
            overflowY: 'auto',
            overflowX: 'hidden',
            WebkitOverflowScrolling: 'touch',
            overscrollBehaviorY: 'contain',
            padding: '1.15rem 1rem calc(2rem + env(safe-area-inset-bottom, 0px)) 1rem',
            boxSizing: 'border-box',
            width: '100%'
          }}>
          <div style={{ maxWidth: '600px', width: '100%', margin: '0 auto', boxSizing: 'border-box' }}>

            {/* Hero Banner Header */}
            <div
              className="glass-panel"
              style={{
                padding: '1.25rem',
                borderRadius: '1.15rem',
                marginBottom: '1.25rem',
                border: '1px solid var(--border-light)',
                background: 'var(--card-bg-gradient)',
                boxShadow: '0 8px 24px rgba(0,0,0,0.15)'
              }}
            >
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.25rem 0.65rem', borderRadius: '9999px', backgroundColor: 'var(--primary-glow)', border: '1px solid var(--border-light)', color: 'var(--primary)', fontSize: '0.7rem', fontWeight: 700, marginBottom: '0.65rem' }}>
                <Sparkles size={12} /> Tipe Katalog Item
              </div>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.35rem 0', letterSpacing: '-0.02em' }}>
                Mau Menambahkan Item Apa Hari Ini?
              </h2>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4, fontWeight: 500 }}>
                Pilih tipe item katalog di bawah agar struktur formulir, bidang input, dan atribut spesifik disesuaikan secara otomatis.
              </p>
            </div>

            {/* Product Type Options Grid / List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>

              {/* 1. Barang Fisik */}
              <div
                onClick={() => handleSelectProductType('physical')}
                style={{
                  padding: '1.05rem 1.15rem',
                  borderRadius: '1rem',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '1rem',
                  cursor: 'pointer',
                  transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                }}
                className="mobile-card-hover"
              >
                <div style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '0.85rem',
                  backgroundColor: 'rgba(59, 130, 246, 0.15)',
                  border: '1px solid rgba(59, 130, 246, 0.3)',
                  boxShadow: '0 4px 15px rgba(59, 130, 246, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#3b82f6',
                  flexShrink: 0
                }}>
                  <Package size={24} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.2rem' }}>
                    <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                      Barang Fisik
                    </h4>
                    <span style={{ fontSize: '0.62rem', fontWeight: 700, padding: '0.12rem 0.45rem', borderRadius: '0.35rem', backgroundColor: 'rgba(59, 130, 246, 0.15)', color: 'var(--primary-strong, #1d4ed8)', border: '1px solid rgba(59, 130, 246, 0.3)' }}>
                      Fisik &amp; Stok
                    </span>
                  </div>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0 0 0.45rem 0', lineHeight: 1.35, fontWeight: 500 }}>
                    Pakaian, Aksesoris, Gadget, Kerajinan, &amp; Produk Fisik.
                  </p>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600 }}>
                    <Layers size={12} style={{ flexShrink: 0, opacity: 0.85 }} /> Form: Stok, Kondisi, Berat, Merek, Varian
                  </div>
                </div>
                <div style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: 'rgba(59, 130, 246, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <ChevronRight size={18} style={{ color: '#3b82f6' }} />
                </div>
              </div>

              {/* 2. Menu Kuliner (F&B) */}
              <div
                onClick={() => handleSelectProductType('food')}
                style={{
                  padding: '1.05rem 1.15rem',
                  borderRadius: '1rem',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '1rem',
                  cursor: 'pointer',
                  transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                }}
                className="mobile-card-hover"
              >
                <div style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '0.85rem',
                  backgroundColor: 'rgba(239, 68, 68, 0.15)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  boxShadow: '0 4px 15px rgba(239, 68, 68, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#ef4444',
                  flexShrink: 0
                }}>
                  <Utensils size={24} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.2rem' }}>
                    <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                      Menu Kuliner (F&amp;B)
                    </h4>
                    <span style={{ fontSize: '0.62rem', fontWeight: 700, padding: '0.12rem 0.45rem', borderRadius: '0.35rem', backgroundColor: 'rgba(239, 68, 68, 0.15)', color: 'var(--status-danger-text, #b91c1c)', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
                      Kuliner &amp; F&amp;B
                    </span>
                  </div>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0 0 0.45rem 0', lineHeight: 1.35, fontWeight: 500 }}>
                    Kuliner, Camilan, Frozen Food, Minuman Olahan, &amp; Katering.
                  </p>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600 }}>
                    <Layers size={12} style={{ flexShrink: 0, opacity: 0.85 }} /> Form: Porsi, Expired Date, Suhu Simpan, Sertifikasi
                  </div>
                </div>
                <div style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: 'rgba(239, 68, 68, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <ChevronRight size={18} style={{ color: '#ef4444' }} />
                </div>
              </div>

              {/* 3. Item Digital */}
              <div
                onClick={() => handleSelectProductType('digital')}
                style={{
                  padding: '1.05rem 1.15rem',
                  borderRadius: '1rem',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '1rem',
                  cursor: 'pointer',
                  transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                }}
                className="mobile-card-hover"
              >
                <div style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '0.85rem',
                  backgroundColor: 'rgba(139, 92, 246, 0.15)',
                  border: '1px solid rgba(139, 92, 246, 0.3)',
                  boxShadow: '0 4px 15px rgba(139, 92, 246, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#8b5cf6',
                  flexShrink: 0
                }}>
                  <FileCode size={24} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.2rem' }}>
                    <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                      Item Digital
                    </h4>
                    <span style={{ fontSize: '0.62rem', fontWeight: 700, padding: '0.12rem 0.45rem', borderRadius: '0.35rem', backgroundColor: 'rgba(139, 92, 246, 0.15)', color: 'var(--primary-strong, #6d28d9)', border: '1px solid rgba(139, 92, 246, 0.3)' }}>
                      File &amp; Lisensi
                    </span>
                  </div>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0 0 0.45rem 0', lineHeight: 1.35, fontWeight: 500 }}>
                    E-book, Template, File PDF, Source Code, Lisensi &amp; Unduhan.
                  </p>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600 }}>
                    <Layers size={12} style={{ flexShrink: 0, opacity: 0.85 }} /> Form: Format File, Ukuran File, &amp; Tipe Lisensi
                  </div>
                </div>
                <div style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: 'rgba(139, 92, 246, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <ChevronRight size={18} style={{ color: '#8b5cf6' }} />
                </div>
              </div>

              {/* 4. Jasa & Layanan */}
              <div
                onClick={() => handleSelectProductType('service')}
                style={{
                  padding: '1.05rem 1.15rem',
                  borderRadius: '1rem',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '1rem',
                  cursor: 'pointer',
                  transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                }}
                className="mobile-card-hover"
              >
                <div style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '0.85rem',
                  backgroundColor: 'rgba(245, 158, 11, 0.15)',
                  border: '1px solid rgba(245, 158, 11, 0.3)',
                  boxShadow: '0 4px 15px rgba(245, 158, 11, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#f59e0b',
                  flexShrink: 0
                }}>
                  <Wrench size={24} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.2rem' }}>
                    <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                      Jasa &amp; Layanan
                    </h4>
                    <span style={{ fontSize: '0.62rem', fontWeight: 700, padding: '0.12rem 0.45rem', borderRadius: '0.35rem', backgroundColor: 'rgba(245, 158, 11, 0.15)', color: 'var(--status-warning-text, #92400e)', border: '1px solid rgba(245, 158, 11, 0.3)' }}>
                      Jasa &amp; Sesi
                    </span>
                  </div>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0 0 0.45rem 0', lineHeight: 1.35, fontWeight: 500 }}>
                    Grooming, Desain, Service, Repair, Kursus, &amp; Konsultasi.
                  </p>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600 }}>
                    <Layers size={12} style={{ flexShrink: 0, opacity: 0.85 }} /> Form: Estimasi Durasi, Lokasi Layanan, &amp; Area Jangkauan
                  </div>
                </div>
                <div style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: 'rgba(245, 158, 11, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <ChevronRight size={18} style={{ color: '#f59e0b' }} />
                </div>
              </div>

              {/* 5. Tanaman */}
              <div
                onClick={() => handleSelectProductType('plant')}
                style={{
                  padding: '1.05rem 1.15rem',
                  borderRadius: '1rem',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '1rem',
                  cursor: 'pointer',
                  transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                }}
                className="mobile-card-hover"
              >
                <div style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '0.85rem',
                  backgroundColor: 'rgba(16, 185, 129, 0.15)',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                  boxShadow: '0 4px 15px rgba(16, 185, 129, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#10b981',
                  flexShrink: 0
                }}>
                  <Sprout size={24} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.2rem' }}>
                    <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                      Tanaman
                    </h4>
                    <span style={{ fontSize: '0.62rem', fontWeight: 700, padding: '0.12rem 0.45rem', borderRadius: '0.35rem', backgroundColor: 'rgba(16, 185, 129, 0.15)', color: 'var(--status-success-text, #047857)', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                      Tanaman &amp; Bibit
                    </span>
                  </div>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0 0 0.45rem 0', lineHeight: 1.35, fontWeight: 500 }}>
                    Tanaman Hias Daun, Bibit Buah, Bunga, Kaktus, Bonsai, &amp; Tanaman Air.
                  </p>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600 }}>
                    <Layers size={12} style={{ flexShrink: 0, opacity: 0.85 }} /> Form: Kebutuhan Cahaya, Penyiraman, Media Tanam, Ukuran
                  </div>
                </div>
                <div style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: 'rgba(16, 185, 129, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <ChevronRight size={18} style={{ color: '#10b981' }} />
                </div>
              </div>

              {/* 6. Hewan */}
              <div
                onClick={() => handleSelectProductType('fauna')}
                style={{
                  padding: '1.05rem 1.15rem',
                  borderRadius: '1rem',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '1rem',
                  cursor: 'pointer',
                  transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                }}
                className="mobile-card-hover"
              >
                <div style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '0.85rem',
                  backgroundColor: 'rgba(225, 29, 72, 0.15)',
                  border: '1px solid rgba(225, 29, 72, 0.3)',
                  boxShadow: '0 4px 15px rgba(225, 29, 72, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#e11d48',
                  flexShrink: 0
                }}>
                  <PawPrint size={24} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.2rem' }}>
                    <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                      Hewan
                    </h4>
                    <span style={{ fontSize: '0.62rem', fontWeight: 700, padding: '0.12rem 0.45rem', borderRadius: '0.35rem', backgroundColor: 'rgba(225, 29, 72, 0.15)', color: 'var(--status-danger-text, #b91c1c)', border: '1px solid rgba(225, 29, 72, 0.3)' }}>
                      Hewan
                    </span>
                  </div>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0 0 0.45rem 0', lineHeight: 1.35, fontWeight: 500 }}>
                    Pet Shop, Reptil, Burung, Ikan Hias, Mamalia, &amp; Hewan Peliharaan.
                  </p>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600 }}>
                    <Layers size={12} style={{ flexShrink: 0, opacity: 0.85 }} /> Form: Habitat, Pakan, Ukuran, Berat, Usia
                  </div>
                </div>
                <div style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: 'rgba(225, 29, 72, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <ChevronRight size={18} style={{ color: '#e11d48' }} />
                </div>
              </div>

              {/* 7. Properti & Real Estate */}
              <div
                onClick={() => handleSelectProductType('property')}
                style={{
                  padding: '1.05rem 1.15rem',
                  borderRadius: '1rem',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '1rem',
                  cursor: 'pointer',
                  transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                }}
                className="mobile-card-hover"
              >
                <div style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '0.85rem',
                  backgroundColor: 'rgba(2, 132, 199, 0.15)',
                  border: '1px solid rgba(2, 132, 199, 0.3)',
                  boxShadow: '0 4px 15px rgba(2, 132, 199, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#0284c7',
                  flexShrink: 0
                }}>
                  <Building2 size={24} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.2rem' }}>
                    <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                      Properti &amp; Real Estate
                    </h4>
                    <span style={{ fontSize: '0.62rem', fontWeight: 700, padding: '0.12rem 0.45rem', borderRadius: '0.35rem', backgroundColor: 'rgba(2, 132, 199, 0.15)', color: 'var(--primary-strong, #0369a1)', border: '1px solid rgba(2, 132, 199, 0.3)' }}>
                      Listing Properti
                    </span>
                  </div>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0 0 0.45rem 0', lineHeight: 1.35, fontWeight: 500 }}>
                    Rumah, Apartemen, Tanah, Ruko, Villa, Kost, &amp; Ruang Usaha.
                  </p>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600 }}>
                    <Layers size={12} style={{ flexShrink: 0, opacity: 0.85 }} /> Form: SHM, LT/LB, KT/KM, Listrik, Virtual Tour
                  </div>
                </div>
                <div style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: 'rgba(2, 132, 199, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <ChevronRight size={18} style={{ color: '#0284c7' }} />
                </div>
              </div>

            </div>

          </div>
          </div>
        </div>
      )
  );
};

export default MobileProductTypeSelectorView;
