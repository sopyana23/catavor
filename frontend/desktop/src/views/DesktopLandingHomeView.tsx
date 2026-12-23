import { CookiePreferences } from '../../../shared/monetization/CookiePreferences';
import { TransactionGuide } from '../../../shared/landing/TransactionGuide';
import { normalizeQuickWANumber } from '../../../shared/whatsapp/quickStoreWhatsApp';
import React from 'react';
import { PublicFeaturedShowcase } from '../../../shared/monetization/PublicFeaturedShowcase';
import { scrollToStickyAnchor } from '../../../shared/navigation/scrollAnchor';
import { interpolatePlatformText } from '../../../shared/platform/companyProfile';
import { type DynamicSubscriptionPlan, getPlanFeaturesList, resolvePlanHighlight, resolvePlanPricing } from '../../../shared/subscription/planHelpers';
import { PlanPriceDisplay } from '../../../shared/subscription/PlanPricingBadge';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { CATALOG_TYPES_INFO, LANDING_FAQS } from '../constants/landingConstants';
import { ArrowRight, BadgeCheck, Calendar, Check, CheckCheck, CheckCircle2, ChevronDown, Crown, ExternalLink, Globe, Layers, MessageCircle, PackageCheck, Palette, Scale, ShieldCheck, Sparkles, Star, Store, X, Zap } from 'lucide-react';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface DesktopLandingHomeViewProps {
  desktopIdentity: any;
  dynamicFaqs: any[];
  dynamicPlatformLightLogo: any;
  expandedFaq: any;
  getCleanDomain: (url?: string) => string;
  handleLandingPlanSelect: any;
  platformSettings: any;
  safeRekberHref: any;
  setExpandedFaq: FlexibleSetter;
  setPortalTab: FlexibleSetter;
  subscriptionPlans: any[];
}

export const DesktopLandingHomeView: React.FC<DesktopLandingHomeViewProps> = ({
  desktopIdentity,
  dynamicFaqs,
  dynamicPlatformLightLogo,
  expandedFaq,
  getCleanDomain,
  handleLandingPlanSelect,
  platformSettings,
  safeRekberHref,
  setExpandedFaq,
  setPortalTab,
  subscriptionPlans
}) => {
  return (
    (
          <>
            <main style={{ padding: '3.5rem 2rem 5rem 2rem', maxWidth: '1280px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '6.5rem' }}>
              
              {/* 1. HERO SECTION (CENTERED & IMPACTFUL) */}
              <section style={{ textAlign: 'center', maxWidth: '860px', margin: '0 auto', paddingTop: '1.5rem' }}>
                <div className="hero-pill-badge-clean" style={{ marginBottom: '1.5rem', display: 'inline-flex' }}>
                  <Sparkles size={14} />
                  <span>Platform Katalog Digital &amp; Biolink Usaha Mandiri</span>
                </div>

                <h1 style={{ fontSize: '3.6rem', fontWeight: 900, lineHeight: 1.15, letterSpacing: '-0.035em', color: '#0f172a', marginBottom: '1.5rem' }}>
                  Katalog Produk Interaktif untuk <span style={{ color: '#2563eb' }}>Segala Jenis Usaha</span>
                </h1>

                <p style={{ fontSize: '1.18rem', color: '#475569', lineHeight: 1.65, maxWidth: '800px', margin: '0 auto 2.25rem auto' }}>
                  Gantikan buku menu fisik dan daftar harga manual. Hadirkan website katalog modern responsif yang terhubung langsung ke WhatsApp tanpa potongan komisi.
                </p>

                {/* Value Pills Centered */}
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.65rem', marginBottom: '2.5rem' }}>
                  <span className="hero-value-pill-clean"><Zap size={14} style={{ color: '#2563eb' }} /> Siap dalam 60 Detik</span>
                  <span className="hero-value-pill-clean"><Layers size={14} style={{ color: '#2563eb' }} /> 8 Format Spesifik Usaha</span>
                  <span className="hero-value-pill-clean"><MessageCircle size={14} style={{ color: '#16a34a' }} /> Direct WhatsApp Order</span>
                  <span className="hero-value-pill-clean"><ShieldCheck size={14} style={{ color: '#2563eb' }} /> Proteksi Rekber Syariah</span>
                  <span className="hero-value-pill-clean"><Scale size={14} style={{ color: '#2563eb' }} /> 0% Komisi Penjualan</span>
                </div>

                {/* Primary Action Buttons */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '1rem', marginBottom: '2.5rem' }}>
                  <button className="btn-portal-primary" style={{ padding: '0.95rem 2.25rem', fontSize: '1.05rem', fontWeight: 800 }} onClick={() => handleLandingPlanSelect('free')}>
                    <span>Mulai Buat Katalog — Gratis</span>
                    <ArrowRight size={18} />
                  </button>
                  <a
                    href="#catalog-types"
                    className="btn-portal-secondary"
                    style={{ padding: '0.95rem 1.85rem', fontSize: '1.05rem', textDecoration: 'none' }}
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToStickyAnchor({
                        sectionId: 'catalog-types',
                        headerSelectorOrEl: '.portal-desktop-header',
                        breathingGapPx: 24,
                      });
                    }}
                  >
                    <span>Lihat 8 Tipe Katalog</span>
                  </a>
                </div>

                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.75rem', padding: '0.65rem 1.25rem', borderRadius: '999px', background: '#f8fafc', border: '1px solid #e2e8f0', color: '#64748b', fontSize: '0.86rem' }}>
                  <CheckCircle2 size={16} style={{ color: '#16a34a' }} />
                  <span>Didesain khusus untuk <strong>UMKM, pedagang, kreator &amp; pengelola usaha</strong> di Indonesia</span>
                </div>
              </section>

              {/* 2. 8 SPESIALISASI FORMAT KATALOG */}
              <section id="catalog-types" style={{ scrollMarginTop: '95px' }}>
                <div style={{ textAlign: 'center', marginBottom: '3.5rem' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#2563eb', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Spesialisasi Format</span>
                  <h2 style={{ fontSize: '2.4rem', fontWeight: 900, marginTop: '0.35rem', color: '#0f172a', letterSpacing: '-0.02em' }}>
                    8 Tipe Katalog untuk Berbagai Bidang Usaha
                  </h2>
                  <p style={{ color: '#64748b', fontSize: '1.05rem', maxWidth: '680px', margin: '0.65rem auto 0 auto', lineHeight: 1.6 }}>
                    Bukan sekadar tautan teks biasa. Setiap tipe katalog memiliki struktur formulir dan atribut khusus yang relevan dengan karakteristik produk atau layanan Anda.
                  </p>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
                  {CATALOG_TYPES_INFO.map((cat) => {
                    const IconCmp = cat.icon;
                    return (
                      <div 
                        key={cat.id} 
                        className="portal-card" 
                        style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1rem', borderRadius: '1.15rem', border: '1px solid #e2e8f0', background: '#ffffff', transition: 'all 0.2s ease' }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <div style={{ width: '46px', height: '46px', borderRadius: '12px', background: cat.bgColor, border: `1px solid ${cat.borderColor}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: cat.color }}>
                            <IconCmp size={24} />
                          </div>
                          <span style={{ fontSize: '0.72rem', fontWeight: 800, color: cat.color, background: cat.bgColor, border: `1px solid ${cat.borderColor}`, padding: '0.2rem 0.65rem', borderRadius: '999px' }}>
                            Tipe Katalog
                          </span>
                        </div>

                        <div>
                          <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.25rem 0' }}>{cat.name}</h3>
                          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: cat.color, marginBottom: '0.65rem' }}>{cat.tagline}</div>
                          <p style={{ fontSize: '0.86rem', color: '#475569', margin: 0, lineHeight: 1.6 }}>{cat.description}</p>
                        </div>

                        <div style={{ marginTop: 'auto', paddingTop: '0.85rem', borderTop: '1px solid #f1f5f9', fontSize: '0.76rem', color: '#64748b' }}>
                          <strong style={{ color: '#334155' }}>Contoh:</strong> {cat.examples}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 3. VALUE PILLARS & CORE CAPABILITIES */}
              <section id="features-section" style={{ scrollMarginTop: '95px' }}>
                <div style={{ textAlign: 'center', marginBottom: '3.5rem' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#2563eb', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Keunggulan Utama</span>
                  <h2 style={{ fontSize: '2.4rem', fontWeight: 900, marginTop: '0.35rem', color: '#0f172a', letterSpacing: '-0.02em' }}>
                    Mengapa Pemilik Usaha Memilih Catavor?
                  </h2>
                  <p style={{ color: '#64748b', fontSize: '1rem', maxWidth: '620px', margin: '0.5rem auto 0 auto' }}>
                    Solusi terpadu untuk digitalisasi etalase produk, efisiensi pemesanan WhatsApp, dan branding toko fisik maupun online.
                  </p>
                </div>

                <div className="features-grid-3col">
                  <div className="portal-card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#eff6ff', border: '1px solid #bfdbfe', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563eb' }}>
                      <Layers size={24} />
                    </div>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>8 Format Spesialisasi Produk</h3>
                    <p style={{ fontSize: '0.86rem', color: '#64748b', margin: 0, lineHeight: 1.6 }}>
                      Mendukung Barang Fisik, Kuliner, Jasa, Digital, Hewan, Tanaman, Properti, dan Otomotif dengan formulir atribut spesifik sesuai kebutuhan industri Anda.
                    </p>
                  </div>

                  <div className="portal-card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#f0fdf4', border: '1px solid #bbf7d0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#16a34a' }}>
                      <MessageCircle size={24} />
                    </div>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>Pesanan Terstruktur WhatsApp</h3>
                    <p style={{ fontSize: '0.86rem', color: '#64748b', margin: 0, lineHeight: 1.6 }}>
                      Tombol pesan otomatis mengisi nama produk, harga, varian, dan catatan sehingga penjual dan pembeli tidak perlu mengetik manual.
                    </p>
                  </div>

                  <div className="portal-card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#fef3c7', border: '1px solid #fde68a', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#d97706' }}>
                      <Palette size={24} />
                    </div>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>Kustomisasi Identitas &amp; Tema</h3>
                    <p style={{ fontSize: '0.86rem', color: '#64748b', margin: 0, lineHeight: 1.6 }}>
                      Sesuaikan warna tema katalog, foto profil toko, deskripsi usaha, tautan media sosial, serta jam operasional bisnis Anda.
                    </p>
                  </div>

                  <div className="portal-card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#faf5ff', border: '1px solid #e9d5ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7c3aed' }}>
                      <PackageCheck size={24} />
                    </div>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>Dashboard Manajemen Produk &amp; Stok</h3>
                    <p style={{ fontSize: '0.86rem', color: '#64748b', margin: 0, lineHeight: 1.6 }}>
                      Kelola ratusan produk, atur status ketersediaan (Tersedia, Pre-Order, Buka Jadwal), kompresi WebP otomatis, dan kelola varian dari satu panel admin terpadu.
                    </p>
                  </div>

                  <div className="portal-card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#ecfeff', border: '1px solid #a5f3fc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0891b2' }}>
                      <ShieldCheck size={24} />
                    </div>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>0% Biaya Komisi Transaksi</h3>
                    <p style={{ fontSize: '0.86rem', color: '#64748b', margin: 0, lineHeight: 1.6 }}>
                      Seluruh hasil penjualan dari pelanggan 100% milik Anda seutuhnya. Tidak ada biaya transaksi tersembunyi per order.
                    </p>
                  </div>

                  <div className="portal-card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#fff1f2', border: '1px solid #fecdd3', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#e11d48' }}>
                      <Globe size={24} />
                    </div>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>Biolink Toko Mandiri Responsif</h3>
                    <p style={{ fontSize: '0.86rem', color: '#64748b', margin: 0, lineHeight: 1.6 }}>
                      Miliki alamat katalog web pribadi (catavor.com/nama-usaha) yang super ringan dibuka dari ponsel pelanggan dan siap dipasang di profil media sosial.
                    </p>
                  </div>
                </div>
              </section>

              {/* 4. 3-STEP "CARA KERJA" */}
              <section id="steps-section" style={{ borderTop: '1px solid #e2e8f0', paddingTop: '5.5rem', scrollMarginTop: '0.5rem' }}>
                <div style={{ textAlign: 'center', marginBottom: '3.5rem' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#2563eb', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Kemudahan Operasional</span>
                  <h2 style={{ fontSize: '2.4rem', fontWeight: 900, marginTop: '0.35rem', color: '#0f172a', letterSpacing: '-0.02em' }}>
                    Mulai dalam 3 Langkah Sederhana
                  </h2>
                </div>

                <div className="steps-grid-3col">
                  <div className="portal-card" style={{ padding: '2.25rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
                    <div style={{ width: '44px', height: '44px', borderRadius: '12px', backgroundColor: '#2563eb', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '1.2rem', boxShadow: '0 4px 10px rgba(37, 99, 235, 0.25)' }}>1</div>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>Klaim Tautan &amp; Daftarkan Akun</h3>
                    <p style={{ fontSize: '0.86rem', color: '#64748b', margin: 0, lineHeight: 1.6 }}>
                      Daftar gratis dalam 30 detik dan pilih slug nama toko Anda (contoh: <strong>catavor.com/usaha-anda</strong>).
                    </p>
                  </div>

                  <div className="portal-card" style={{ padding: '2.25rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
                    <div style={{ width: '44px', height: '44px', borderRadius: '12px', backgroundColor: '#2563eb', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '1.2rem', boxShadow: '0 4px 10px rgba(37, 99, 235, 0.25)' }}>2</div>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>Upload Produk &amp; Atur Tarif</h3>
                    <p style={{ fontSize: '0.86rem', color: '#64748b', margin: 0, lineHeight: 1.6 }}>
                      Unggah foto produk, isi harga promo, kategori, profil bisnis, nomor WhatsApp, dan jam operasional.
                    </p>
                  </div>

                  <div className="portal-card" style={{ padding: '2.25rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
                    <div style={{ width: '44px', height: '44px', borderRadius: '12px', backgroundColor: '#2563eb', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '1.2rem', boxShadow: '0 4px 10px rgba(37, 99, 235, 0.25)' }}>3</div>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>Bagikan Biolink &amp; Terima Pesanan</h3>
                    <p style={{ fontSize: '0.86rem', color: '#64748b', margin: 0, lineHeight: 1.6 }}>
                      Pasang link di bio media sosial (Instagram, TikTok, WhatsApp). Pelanggan memesan langsung ke WhatsApp atau transaksi terproteksi Rekber Syariah.
                    </p>
                  </div>
                </div>
              </section>

              {/* 5. KEMITRAAN RESMI REKBER & TRANSAKSI AMAN ESCROW */}
              {platformSettings.rekber_enabled !== '0' && platformSettings.rekber_enabled !== 'false' && (
              <section id="escrow-partner" style={{ borderTop: '1px solid #e2e8f0', paddingTop: '5.5rem', scrollMarginTop: '95px' }}>
                <TransactionGuide partner={platformSettings.rekber_partner_name}>
                <div style={{ textAlign: 'center', maxWidth: '820px', margin: '0 auto 3.5rem auto' }}>
                  <div className="hero-pill-badge-clean" style={{ marginBottom: '1.25rem', display: 'inline-flex', alignItems: 'center', gap: '0.45rem', backgroundColor: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0', padding: '0.35rem 0.95rem', borderRadius: '999px', fontSize: '0.78rem', fontWeight: 800 }}>
                    <ShieldCheck size={15} style={{ color: '#166534' }} />
                    <span>Kemitraan Resmi &amp; Transaksi Aman Escrow</span>
                  </div>
                  <h2 style={{ fontSize: '2.35rem', fontWeight: 900, color: '#0f172a', letterSpacing: '-0.02em', margin: '0 0 1rem 0', lineHeight: 1.25 }}>
                    Belanja Tenang &amp; Bebas Ragu Bersama <span style={{ color: '#2563eb' }}>{platformSettings.rekber_partner_name || 'Rekber Syariah'}</span>
                  </h2>
                  <p style={{ fontSize: '0.98rem', color: '#64748b', lineHeight: 1.65, margin: 0 }}>
                    Platform {desktopIdentity.brandName} bekerja sama resmi dengan <strong>{platformSettings.rekber_partner_name || 'Rekber Syariah'}</strong> (<a href={safeRekberHref} target="_blank" rel="noopener noreferrer" style={{ color: '#2563eb', textDecoration: 'none', fontWeight: 700 }}>{getCleanDomain(platformSettings.rekber_website_url)}</a>) guna menghadirkan fasilitas rekening bersama pihak ketiga yang amanah, adil, transparan, dan 100% bebas riba.
                  </p>
                </div>

                {/* 2-Column Grid: Left Card (What is Rekber & Flow), Right Card (Official Partner Card & Contacts) */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.75rem', marginBottom: '2.5rem' }}>
                  
                  {/* Card 1: Pengertian, Manfaat & Alur Flow di Catavor */}
                  <div className="portal-card" style={{ padding: '2.25rem', display: 'flex', flexDirection: 'column', gap: '1.35rem', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '1.25rem', boxShadow: '0 10px 30px -10px rgba(15, 23, 42, 0.05)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                      <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: '1px solid #dbeafe' }}>
                        <Scale size={22} />
                      </div>
                      <div>
                        <h3 style={{ fontSize: '1.18rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
                          Apa Itu Rekening Bersama (Escrow)?
                        </h3>
                        <span style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 600 }}>
                          Perlindungan transaksi netral antara Pembeli &amp; Penjual
                        </span>
                      </div>
                    </div>

                    <p style={{ fontSize: '0.88rem', color: '#475569', lineHeight: 1.65, margin: 0 }}>
                      Catavor adalah direktori dan katalog usaha langsung tanpa memotong komisi penjualan sepeser pun (0% komisi). Namun, saat bertransaksi jarak jauh antar kota atau untuk barang bernilai tinggi, rasa khawatir tertipu sering kali menjadi kendala. 
                    </p>

                    <div style={{ padding: '1rem 1.15rem', borderRadius: '0.85rem', background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '0.84rem', color: '#334155', lineHeight: 1.6 }}>
                      <strong style={{ color: '#0f172a' }}>Cara Kerja Proteksi:</strong> Dana pembayaran pembeli ditampung sementara di rekening escrow resmi mitra. Uang <em>tidak akan diteruskan</em> ke penjual hingga pembeli menerima dan memverifikasi barang dalam kondisi baik.
                    </div>

                    {/* Benefit Points */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', borderTop: '1px solid #f1f5f9', paddingTop: '1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
                        <CheckCircle2 size={18} style={{ color: '#16a34a', flexShrink: 0, marginTop: '0.15rem' }} />
                        <div style={{ fontSize: '0.84rem', color: '#334155', lineHeight: 1.5 }}>
                          <strong style={{ color: '#0f172a' }}>Bagi Pembeli:</strong> Tenang dan bebas risiko penipuan online. Barang pasti dikirim atau dana kembali utuh.
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
                        <CheckCircle2 size={18} style={{ color: '#16a34a', flexShrink: 0, marginTop: '0.15rem' }} />
                        <div style={{ fontSize: '0.84rem', color: '#334155', lineHeight: 1.5 }}>
                          <strong style={{ color: '#0f172a' }}>Bagi Penjual:</strong> Meningkatkan kepercayaan calon pembeli luar kota secara instan sehingga penjualan lebih cepat closing.
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card 2: Profil Mitra Resmi & Kontak Dinamis Database */}
                  <div className="portal-card" style={{ padding: '2.25rem', display: 'flex', flexDirection: 'column', gap: '1.35rem', background: 'linear-gradient(180deg, #f8fafc 0%, #ffffff 100%)', border: '1.5px solid #bfdbfe', borderRadius: '1.25rem', boxShadow: '0 12px 35px -10px rgba(37, 99, 235, 0.08)', position: 'relative' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                        {platformSettings.rekber_logo_url ? (
                          <div style={{
                            width: '46px',
                            height: '46px',
                            borderRadius: '12px',
                            background: '#ffffff',
                            border: '1.5px solid #bfdbfe',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            boxShadow: '0 4px 12px rgba(37, 99, 235, 0.12)',
                            padding: '4px',
                            overflow: 'hidden'
                          }}>
                            <img
                              src={platformSettings.rekber_logo_url}
                              alt={platformSettings.rekber_partner_name || 'Mitra Rekber'}
                              width={36}
                              height={36}
                              loading="lazy"
                              decoding="async"
                              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                            />
                          </div>
                        ) : (
                          <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)' }}>
                            <BadgeCheck size={22} />
                          </div>
                        )}
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                            <h3 style={{ fontSize: '1.22rem', fontWeight: 900, margin: 0, color: '#0f172a' }}>
                              {platformSettings.rekber_partner_name || 'Rekber Syariah'}
                            </h3>
                            <span style={{ fontSize: '0.65rem', fontWeight: 800, background: '#dcfce7', color: '#166534', padding: '0.15rem 0.45rem', borderRadius: '999px', border: '1px solid #bbf7d0' }}>
                              TERVERIFIKASI
                            </span>
                          </div>
                          <span style={{ fontSize: '0.78rem', color: '#2563eb', fontWeight: 700 }}>
                            Mitra Escrow Resmi Platform {desktopIdentity.brandName}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Partner Highlights */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.75rem' }}>
                      <div style={{ padding: '0.85rem 1rem', background: '#ffffff', borderRadius: '0.75rem', border: '1px solid #e2e8f0' }}>
                        <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.2rem' }}>Sistem Transaksi</div>
                        <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a' }}>Grup WhatsApp 3 Pihak</div>
                      </div>
                      <div style={{ padding: '0.85rem 1rem', background: '#ffffff', borderRadius: '0.75rem', border: '1px solid #e2e8f0' }}>
                        <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.2rem' }}>Prinsip Syariah</div>
                        <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#15803d' }}>Amanah &amp; Bebas Riba</div>
                      </div>
                    </div>

                    {/* Partner Details Table / List */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', background: '#ffffff', padding: '1.1rem', borderRadius: '0.85rem', border: '1px solid #e2e8f0', fontSize: '0.84rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ color: '#64748b', fontWeight: 600 }}>Situs Web Resmi:</span>
                        <a
                          href={safeRekberHref}
                          target="_blank" 
                          rel="noopener noreferrer" 
                          style={{ color: '#2563eb', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.3rem', textDecoration: 'none' }}
                        >
                          <span>{getCleanDomain(platformSettings.rekber_website_url)}</span>
                          <ExternalLink size={13} />
                        </a>
                      </div>
                      <div style={{ height: '1px', backgroundColor: '#f1f5f9' }} />
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ color: '#64748b', fontWeight: 600 }}>WhatsApp Resmi Admin:</span>
                        <a 
                          href={`https://wa.me/${normalizeQuickWANumber(platformSettings.rekber_wa_number || '62811220227')}`}
                          target="_blank" 
                          rel="noopener noreferrer" 
                          style={{ color: '#15803d', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.3rem', textDecoration: 'none' }}
                        >
                          <MessageCircle size={14} />
                          <span>+{normalizeQuickWANumber(platformSettings.rekber_wa_number || '62811220227')}</span>
                        </a>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div style={{ display: 'flex', gap: '0.75rem', marginTop: 'auto' }}>
                      <a
                        href={safeRekberHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-portal-secondary"
                        style={{ flex: 1, padding: '0.65rem 0.95rem', fontSize: '0.82rem', fontWeight: 700, borderRadius: '0.65rem', justifyContent: 'center', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', border: '1px solid #cbd5e1' }}
                      >
                        <ExternalLink size={14} />
                        <span>Kunjungi Situs Mitra</span>
                      </a>
                      <a
                        href={`https://wa.me/${normalizeQuickWANumber(platformSettings.rekber_wa_number || '62811220227')}?text=${encodeURIComponent('Halo Admin Rekber Syariah, saya ingin berkonsultasi mengenai transaksi pembelian barang melalui platform Catavor.')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-portal-primary"
                        style={{ flex: 1, padding: '0.65rem 0.95rem', fontSize: '0.82rem', fontWeight: 800, borderRadius: '0.65rem', justifyContent: 'center', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#15803d', backgroundImage: 'none', color: '#ffffff' }}
                      >
                        <MessageCircle size={15} />
                        <span>Hubungi Rekber</span>
                      </a>
                    </div>
                  </div>
                </div>

                {/* 4-Step Interactive Flow & Buyer Activation Guide */}
                <div className="portal-card" style={{ padding: '2.25rem', borderRadius: '1.25rem', background: '#ffffff', border: '1px solid #e2e8f0', boxShadow: '0 8px 24px -8px rgba(15, 23, 42, 0.04)' }}>
                  <div style={{ textAlign: 'center', maxWidth: '640px', margin: '0 auto 2rem auto' }}>
                    <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#2563eb', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Panduan Transaksi Mudah
                    </span>
                    <h3 style={{ fontSize: '1.45rem', fontWeight: 900, color: '#0f172a', margin: '0.25rem 0 0.5rem 0' }}>
                      Bagaimana Alur Transaksi via Rekber di Catavor?
                    </h3>
                    <p style={{ fontSize: '0.84rem', color: '#64748b', margin: 0, lineHeight: 1.5 }}>
                      Proses aman, transparan, dan terkoordinasi dalam 4 langkah terarah
                    </p>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
                    <div style={{ padding: '1.25rem', borderRadius: '0.85rem', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                      <div style={{ width: '30px', height: '30px', borderRadius: '8px', background: '#2563eb', color: '#ffffff', fontWeight: 900, fontSize: '0.88rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>1</div>
                      <h4 style={{ fontSize: '0.92rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>Pilih Produk &amp; Sepakati</h4>
                      <p style={{ fontSize: '0.78rem', color: '#64748b', margin: 0, lineHeight: 1.5 }}>
                        Pembeli memilih produk di katalog merchant. Pada rincian item, pilih opsi transaksi aman Rekber atau minta penjual memproses lewat rekber.
                      </p>
                    </div>

                    <div style={{ padding: '1.25rem', borderRadius: '0.85rem', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                      <div style={{ width: '30px', height: '30px', borderRadius: '8px', background: '#2563eb', color: '#ffffff', fontWeight: 900, fontSize: '0.88rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>2</div>
                      <h4 style={{ fontSize: '0.92rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>Buat Grup WhatsApp 3 Pihak</h4>
                      <p style={{ fontSize: '0.78rem', color: '#64748b', margin: 0, lineHeight: 1.5 }}>
                        Admin resmi {platformSettings.rekber_partner_name || 'Rekber Syariah'} akan membuatkan grup koordinasi WhatsApp resmi bersama Pembeli dan Penjual.
                      </p>
                    </div>

                    <div style={{ padding: '1.25rem', borderRadius: '0.85rem', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                      <div style={{ width: '30px', height: '30px', borderRadius: '8px', background: '#2563eb', color: '#ffffff', fontWeight: 900, fontSize: '0.88rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>3</div>
                      <h4 style={{ fontSize: '0.92rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>Setor Escrow &amp; Kirim Barang</h4>
                      <p style={{ fontSize: '0.78rem', color: '#64748b', margin: 0, lineHeight: 1.5 }}>
                        Pembeli mentransfer dana ke rekening resmi Rekber. Setelah dana terkonfirmasi aman oleh admin, Penjual mengirimkan barang pesanan.
                      </p>
                    </div>

                    <div style={{ padding: '1.25rem', borderRadius: '0.85rem', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                      <div style={{ width: '30px', height: '30px', borderRadius: '8px', backgroundColor: '#15803d', color: '#ffffff', fontWeight: 900, fontSize: '0.88rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>4</div>
                      <h4 style={{ fontSize: '0.92rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>Cek Barang &amp; Dana Cair</h4>
                      <p style={{ fontSize: '0.78rem', color: '#64748b', margin: 0, lineHeight: 1.5 }}>
                        Pembeli menerima paket &amp; memeriksa kesesuaiannya. Begitu pembeli menyatakan OK, dana langsung dicairkan ke rekening Penjual.
                      </p>
                    </div>
                  </div>

                  {/* Callout: Bagaimana jika tombol Rekber belum muncul di toko? */}
                  <div style={{ padding: '1.25rem 1.5rem', borderRadius: '0.95rem', background: 'linear-gradient(135deg, #eff6ff 0%, #f0fdf4 100%)', border: '1px solid #bfdbfe', display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
                    <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#2563eb', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: '0.15rem' }}>
                      <MessageCircle size={18} />
                    </div>
                    <div style={{ flex: 1, fontSize: '0.85rem', color: '#334155', lineHeight: 1.6 }}>
                      <h5 style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.25rem 0' }}>
                        Tips Pembeli: Bagaimana Jika Penjual Belum Mengaktifkan Tombol Rekber?
                      </h5>
                      <p style={{ margin: '0 0 0.5rem 0' }}>
                        Jika pada katalog produk yang Anda minati opsi Rekber belum tampil, jangan ragu untuk <strong>meminta langsung kepada penjual via chat WhatsApp</strong>. Cukup sampaikan:
                      </p>
                      <div style={{ padding: '0.65rem 0.95rem', borderRadius: '0.55rem', background: '#ffffff', border: '1px dashed #93c5fd', color: '#1e293b', fontStyle: 'italic', fontSize: '0.82rem', fontWeight: 600 }}>
                        &ldquo;Halo kak, saya berminat memesan produk ini. Agar transaksi lebih aman dan nyaman bersama, apakah pembayarannya bisa melalui mitra resmi Rekber Syariah ({getCleanDomain(platformSettings.rekber_website_url)})? Terima kasih.&rdquo;
                      </div>
                      <span style={{ display: 'inline-block', marginTop: '0.5rem', fontSize: '0.76rem', color: '#64748b' }}>
                        *Penjual dapat mengaktifkan fitur WhatsApp Rekber dengan mudah melalui menu Pengaturan Toko di dashboard admin mereka.
                      </span>
                    </div>
                  </div>
                </div>
                </TransactionGuide>
              </section>
              )}

              {/* 6. TRANSPARENT PRICING SECTION */}
              <section id="pricing-desktop" style={{ borderTop: '1px solid #e2e8f0', paddingTop: '5.5rem', scrollMarginTop: '0.5rem' }}>
                <div style={{ textAlign: 'center', marginBottom: '3.5rem' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#2563eb', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Investasi Terjangkau</span>
                  <h2 style={{ fontSize: '2.4rem', fontWeight: 900, marginTop: '0.35rem', color: '#0f172a', letterSpacing: '-0.02em' }}>
                    Pilihan Paket Sesuai Skala Usaha
                  </h2>
                  <p style={{ color: '#64748b', fontSize: '1rem', maxWidth: '550px', margin: '0.5rem auto 1.5rem auto' }}>
                    Mulai gratis selamanya untuk pemula, atau upgrade ke Pro untuk fitur tanpa batas.
                  </p>

                  {/* Monthly Billing Indicator (Monthly Only) */}
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.4rem 1.15rem', borderRadius: '999px', background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', fontSize: '0.82rem', fontWeight: 700 }}>
                    <Calendar size={15} />
                    <span>Tagihan Bulanan (1 Bulan)</span>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', maxWidth: '1100px', margin: '0 auto' }}>
                  {(() => {
                    const freePlan: Partial<DynamicSubscriptionPlan> = subscriptionPlans.find(p => p.code === 'free') || {
                      code: 'free',
                      name: 'Gratis',
                      badge_label: 'Pemula',
                      description: 'Cocok untuk usaha rintisan yang baru memulai digitalisasi produk & katalog online.',
                      price_monthly: 0,
                      max_items: 15,
                      storage_limit_bytes: 100 * 1024 * 1024,
                      max_images_per_item: 10,
                      has_custom_domain: false,
                      has_verified_badge: false,
                      has_priority_search: false,
                      has_priority_support: false
                    };
                    const starterPlan: Partial<DynamicSubscriptionPlan> = subscriptionPlans.find(p => p.code === 'pro_starter') || {
                      code: 'pro_starter',
                      name: 'Pro Starter',
                      badge_label: 'Populer',
                      description: 'Untuk toko aktif & UKM berkembang dengan kuota item besar & branding mandiri.',
                      price_monthly: 30000,
                      max_items: 150,
                      storage_limit_bytes: 2 * 1024 * 1024 * 1024,
                      max_images_per_item: 10,
                      has_custom_domain: false,
                      has_verified_badge: true,
                      has_priority_search: true,
                      has_priority_support: false,
                      is_highlighted: true
                    };
                    const bizPlan: Partial<DynamicSubscriptionPlan> = subscriptionPlans.find(p => p.code === 'pro_business') || {
                      code: 'pro_business',
                      name: 'Pro Bisnis',
                      badge_label: 'UNLIMITED + DOMAIN',
                      description: 'Solusi terlengkap dengan postingan tak terbatas dan alamat website domain Anda sendiri.',
                      price_monthly: 129000,
                      max_items: -1,
                      storage_limit_bytes: 10 * 1024 * 1024 * 1024,
                      max_images_per_item: 10,
                      has_custom_domain: true,
                      has_verified_badge: true,
                      has_priority_search: true,
                      has_priority_support: true
                    };
                    const freePricing = resolvePlanPricing(freePlan);
                    const starterPricing = resolvePlanPricing(starterPlan);
                    const bizPricing = resolvePlanPricing(bizPlan);
                    const freeHL = resolvePlanHighlight(freePlan);
                    const starterHL = resolvePlanHighlight(starterPlan);
                    const bizHL = resolvePlanHighlight(bizPlan);
                    const freeFeatures = getPlanFeaturesList(freePlan);
                    const starterFeatures = getPlanFeaturesList(starterPlan);
                    const bizFeatures = getPlanFeaturesList(bizPlan);
                    return (
                      <>
                  {/* Free Plan Card */}
                  <div className="portal-card" data-plan-code="free" data-highlighted={freeHL.isHighlighted ? 'true' : 'false'} style={{ padding: '2rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', borderRadius: '1rem', background: freeHL.surfaceBg, border: freeHL.borderStyle, boxShadow: freeHL.glowShadow, position: 'relative' }}>
                    {freeHL.isHighlighted && (
                      <div data-highlight-badge="free" style={{ position: 'absolute', top: '-0.75rem', right: '1.5rem', background: freeHL.badgeBg, color: freeHL.badgeTextColor, fontSize: '0.68rem', fontWeight: 900, padding: '0.2rem 0.75rem', borderRadius: '999px', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', textTransform: 'uppercase' }}>
                        <Star size={12} /> <span>{freeHL.badgeText}</span>
                      </div>
                    )}
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.8rem', fontWeight: 800, color: freeHL.isHighlighted ? freeHL.accentColor : '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{freePlan.name || 'Gratis'}</span>
                        <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#166534', background: '#dcfce7', padding: '0.2rem 0.6rem', borderRadius: '999px' }}>
                          {freePricing.effectivePrice === 0 ? 'Rp 0' : `Rp ${freePricing.effectivePrice.toLocaleString('id-ID')}`}
                        </span>
                      </div>
                      <div style={{ margin: '0.75rem 0 1rem 0' }}>
                        <PlanPriceDisplay
                          plan={freePlan}
                          accentColor={freeHL.isHighlighted ? freeHL.accentColor : '#0f172a'}
                          priceColor={freeHL.isHighlighted ? freeHL.accentColor : '#0f172a'}
                          mutedColor="#64748b"
                          size="lg"
                          periodLabel={freePricing.effectivePrice > 0 ? '/ bulan' : '/ selamanya'}
                          freeLabel="Rp 0"
                        />
                      </div>
                      <p style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '1.25rem', lineHeight: 1.5 }}>
                        {freePlan.description || 'Cocok untuk usaha rintisan yang baru memulai digitalisasi produk & katalog online.'}
                      </p>
                      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.85rem', color: '#334155' }}>
                        {freeFeatures.map((feat, idx) => (
                          <li key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: feat.included ? '#334155' : '#64748b' }}>
                            {feat.included ? <Check size={16} style={{ color: '#15803d', flexShrink: 0 }} /> : <X size={16} style={{ color: '#64748b', flexShrink: 0 }} />}
                            <span style={{ fontWeight: feat.highlight ? 700 : 400 }}>{feat.label}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <button
                      className={freeHL.isHighlighted ? 'btn-portal-primary' : 'btn-portal-secondary'}
                      style={{ width: '100%', padding: '0.8rem', marginTop: '2rem', justifyContent: 'center', fontWeight: 700, ...(freeHL.isHighlighted ? { background: freeHL.badgeBg, color: freeHL.badgeTextColor } : {}) }}
                      onClick={() => handleLandingPlanSelect('free')}
                    >
                      <span>Daftar {freePlan.name || 'Gratis'} Sekarang</span>
                      {freeHL.isHighlighted && <ArrowRight size={16} />}
                    </button>
                  </div>

                  {/* Pro Starter Plan Card */}
                  <div className="portal-card" data-plan-code="pro_starter" data-highlighted={starterHL.isHighlighted ? 'true' : 'false'} style={{ padding: '2rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', border: starterHL.borderStyle, background: starterHL.surfaceBg, boxShadow: starterHL.glowShadow, position: 'relative', borderRadius: '1rem' }}>
                    {(starterHL.isHighlighted || Boolean(starterPlan.badge_label)) && (
                      <div data-highlight-badge="pro_starter" style={{ position: 'absolute', top: '-0.75rem', right: '1.5rem', background: starterHL.isHighlighted ? starterHL.badgeBg : '#f1f5f9', color: starterHL.isHighlighted ? starterHL.badgeTextColor : '#475569', border: starterHL.isHighlighted ? 'none' : '1px solid #cbd5e1', fontSize: '0.68rem', fontWeight: 800, padding: '0.2rem 0.75rem', borderRadius: '999px', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', textTransform: 'uppercase' }}>
                        {starterHL.isHighlighted && <Star size={12} />}
                        <span>{starterHL.isHighlighted ? starterHL.badgeText : starterPlan.badge_label}</span>
                      </div>
                    )}
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0369a1', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{starterPlan.name || 'Pro Starter'}</span>
                      </div>
                      <div style={{ margin: '0.75rem 0 1rem 0' }}>
                        <PlanPriceDisplay
                          plan={starterPlan}
                          accentColor="#0369a1"
                          priceColor="#0369a1"
                          mutedColor="#64748b"
                          size="lg"
                          periodLabel={starterPricing.effectivePrice > 0 ? '/ bulan' : ''}
                        />
                      </div>
                      <p style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '1.25rem', lineHeight: 1.5 }}>
                        {starterPlan.description || 'Untuk toko aktif & UKM berkembang dengan kuota item besar & branding mandiri.'}
                      </p>
                      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.85rem', color: '#0f172a' }}>
                        {starterFeatures.map((feat, idx) => (
                          <li key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: feat.included ? '#0f172a' : '#64748b' }}>
                            {feat.included ? <CheckCheck size={18} style={{ color: '#0369a1', flexShrink: 0 }} /> : <X size={16} style={{ color: '#64748b', flexShrink: 0 }} />}
                            <span style={{ fontWeight: feat.highlight ? 700 : 400 }}>{feat.label}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <button className="btn-portal-primary" style={{ width: '100%', padding: '0.8rem', marginTop: '2rem', justifyContent: 'center', fontSize: '0.9rem', backgroundColor: '#0369a1', backgroundImage: 'linear-gradient(135deg, #0369a1 0%, #075985 100%)', color: '#ffffff' }} onClick={() => handleLandingPlanSelect('pro_starter')}>
                      <span>Pilih {starterPlan.name || 'Pro Starter'}</span>
                      <ArrowRight size={16} />
                    </button>
                  </div>

                  {/* Pro Business Plan Card */}
                  <div className="portal-card" data-plan-code="pro_business" data-highlighted={bizHL.isHighlighted ? 'true' : 'false'} style={{ padding: '2rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', border: bizHL.borderStyle, background: bizHL.surfaceBg, boxShadow: bizHL.glowShadow, position: 'relative', borderRadius: '1rem' }}>
                    {(bizHL.isHighlighted || Boolean(bizPlan.badge_label)) && (
                      <div data-highlight-badge="pro_business" style={{ position: 'absolute', top: '-0.75rem', right: '1.5rem', background: bizHL.isHighlighted ? bizHL.badgeBg : '#f1f5f9', color: bizHL.isHighlighted ? bizHL.badgeTextColor : '#475569', border: bizHL.isHighlighted ? 'none' : '1px solid #cbd5e1', fontSize: '0.68rem', fontWeight: 900, padding: '0.2rem 0.75rem', borderRadius: '999px', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', textTransform: 'uppercase' }}>
                        <Crown size={12} /> <span>{bizHL.isHighlighted ? bizHL.badgeText : bizPlan.badge_label}</span>
                      </div>
                    )}
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#b45309', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{bizPlan.name || 'Pro Bisnis'}</span>
                      </div>
                      <div style={{ margin: '0.75rem 0 1rem 0' }}>
                        <PlanPriceDisplay
                          plan={bizPlan}
                          accentColor="#b45309"
                          priceColor="#b45309"
                          mutedColor="#64748b"
                          size="lg"
                          periodLabel={bizPricing.effectivePrice > 0 ? '/ bulan' : ''}
                        />
                      </div>
                      <p style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '1.25rem', lineHeight: 1.5 }}>
                        {bizPlan.description || 'Solusi terlengkap dengan postingan tak terbatas dan alamat website domain Anda sendiri.'}
                      </p>
                      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.85rem', color: '#0f172a' }}>
                        {bizFeatures.map((feat, idx) => (
                          <li key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: feat.included ? '#0f172a' : '#64748b' }}>
                            {feat.included ? <CheckCheck size={18} style={{ color: '#b45309', flexShrink: 0 }} /> : <X size={16} style={{ color: '#64748b', flexShrink: 0 }} />}
                            <span style={{ fontWeight: feat.highlight ? 700 : 400 }}>{feat.label}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <button className="btn-portal-primary" style={{ width: '100%', padding: '0.8rem', marginTop: '2rem', justifyContent: 'center', fontSize: '0.9rem', backgroundColor: '#f59e0b', backgroundImage: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', color: '#000000', fontWeight: 900 }} onClick={() => handleLandingPlanSelect('pro_business')}>
                      <span>Pilih {bizPlan.name || 'Pro Bisnis'}</span>
                      <ArrowRight size={16} />
                    </button>
                  </div>
                      </>
                    );
                  })()}
                </div>
              </section>

              {/* 7. FAQ ACCORDION SECTION */}
              <section id="faq-section" style={{ borderTop: '1px solid #e2e8f0', paddingTop: '5.5rem', scrollMarginTop: '0.5rem' }}>
                <div style={{ textAlign: 'center', marginBottom: '3.5rem' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#2563eb', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Pusat Bantuan</span>
                  <h2 style={{ fontSize: '2.4rem', fontWeight: 900, marginTop: '0.35rem', color: '#0f172a', letterSpacing: '-0.02em' }}>
                    Pertanyaan yang Sering Diajukan
                  </h2>
                </div>

                <div style={{ maxWidth: '820px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {(dynamicFaqs.length > 0
                    ? dynamicFaqs
                    : LANDING_FAQS.map((f, i) => ({ id: i, question: f.q, answer: f.a, category: 'Umum', sort_order: i + 1, is_active: true }))
                  ).map((faq, idx) => {
                    const isOpen = expandedFaq === idx;
                    const questionText = interpolatePlatformText(faq.question, platformSettings);
                    const answerText = interpolatePlatformText(faq.answer, platformSettings);
                    return (
                      <div key={faq.id || idx} className={`faq-accordion-clean ${isOpen ? 'active' : ''}`}>
                        <div 
                          onClick={() => setExpandedFaq(isOpen ? null : idx)}
                          style={{ padding: '1.25rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                        >
                          <h4 style={{ fontSize: '0.98rem', fontWeight: 700, color: '#0f172a', margin: 0, flex: 1, paddingRight: '1rem' }}>
                            {questionText}
                          </h4>
                          <ChevronDown size={18} style={{ color: isOpen ? '#2563eb' : '#94a3b8', transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease', flexShrink: 0 }} />
                        </div>
                        {isOpen && (
                          <div style={{ padding: '0 1.5rem 1.35rem 1.5rem', fontSize: '0.88rem', color: '#475569', lineHeight: 1.65, borderTop: '1px solid #f1f5f9', paddingTop: '1rem' }}>
                            {answerText}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 8. BOTTOM HERO CTA BANNER */}
              <section style={{ padding: '3.5rem 3rem', borderRadius: '1.5rem', backgroundColor: '#1e3a8a', backgroundImage: 'linear-gradient(135deg, #1e3a8a 0%, #1d4ed8 50%, #2563eb 100%)', color: '#ffffff', textAlign: 'center', boxShadow: '0 25px 50px -12px rgba(37, 99, 235, 0.35)', position: 'relative', overflow: 'hidden' }}>
                <div style={{ position: 'relative', zIndex: 2, maxWidth: '720px', margin: '0 auto' }}>
                  <h2 style={{ fontSize: '2.5rem', fontWeight: 900, marginBottom: '0.85rem', letterSpacing: '-0.02em', color: '#ffffff' }}>
                    Siap Memulai Digitalisasi Katalog Bisnis Anda?
                  </h2>
                  <p style={{ fontSize: '1.05rem', color: '#dbeafe', marginBottom: '2rem', lineHeight: 1.6 }}>
                    Daftar sekarang dan publikasikan katalog produk interaktif Anda dalam 60 detik. Gratis selamanya tanpa kartu kredit.
                  </p>
                  <button className="btn-portal-secondary" style={{ padding: '0.9rem 2.2rem', fontSize: '1rem', fontWeight: 800, color: '#1d4ed8' }} onClick={() => handleLandingPlanSelect('free')}>
                    <span>Buat Link Katalog Saya</span>
                    <ArrowRight size={18} />
                  </button>
                </div>
              </section>
              <PublicFeaturedShowcase device="desktop" />
            </main>
            
            {/* Corporate Footer */}
            <ErrorBoundary sectionName="Footer (Desktop)">
            <footer style={{ borderTop: '1px solid #e2e8f0', padding: '3rem 2rem', background: '#ffffff' }}>
              <div style={{ maxWidth: '1280px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  {dynamicPlatformLightLogo ? (
                    <img
                      src={dynamicPlatformLightLogo}
                      alt={desktopIdentity.brandName}
                      width={140}
                      height={28}
                      loading="lazy"
                      decoding="async"
                      style={{ height: '28px', width: 'auto', maxWidth: '140px', objectFit: 'contain', display: 'block' }}
                    />
                  ) : (
                    <>
                      <div style={{ width: '30px', height: '30px', borderRadius: '8px', background: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff' }}>
                        <Store size={16} />
                      </div>
                      <span style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>{desktopIdentity.brandName}</span>
                    </>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', marginLeft: '0.5rem' }}>
                    <span style={{ color: '#64748b', fontSize: '0.82rem', fontWeight: 600 }}>
                      {desktopIdentity.copyrightText}
                    </span>
                    {(desktopIdentity.companyName || desktopIdentity.companyAddress || desktopIdentity.officialEmail) && (
                      <span style={{ color: '#64748b', fontSize: '0.75rem' }}>
                        {[desktopIdentity.companyName, desktopIdentity.companyAddress, desktopIdentity.officialEmail].filter(Boolean).join(' • ')}
                      </span>
                    )}
                  </div>
                </div>

                <nav aria-label="Tautan Footer Platform" style={{ display: 'flex', gap: '1.15rem', alignItems: 'center', flexWrap: 'wrap', fontSize: '0.82rem' }}>
                  {[
                    { href: '/tentang-kami', tab: 'about' as const, label: 'Tentang Kami' },
                    { href: '/kontak', tab: 'contact' as const, label: 'Kontak' },
                    { href: '/bantuan', tab: 'help' as const, label: 'Pusat Bantuan' },
                    { href: '/terms', tab: 'terms' as const, label: 'Syarat & Ketentuan' },
                    { href: '/privacy', tab: 'privacy' as const, label: 'Kebijakan Privasi' },
                    { href: '/acceptable-use', tab: 'acceptable_use' as const, label: 'Ketentuan Penggunaan' },
                  ].map((item, idx) => (
                    <React.Fragment key={item.href}>
                      {idx > 0 && <span style={{ color: '#cbd5e1' }} aria-hidden="true">•</span>}
                      <a
                        href={item.href}
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                          e.preventDefault();
                          setPortalTab(item.tab);
                          window.scrollTo({ top: 0, behavior: 'auto' });
                        }}
                        style={{ color: '#475569', textDecoration: 'none', fontWeight: 600 }}
                      >
                        {item.label}
                      </a>
                    </React.Fragment>
                  ))}
                  <CookiePreferences />
                </nav>
              </div>
            </footer>
            </ErrorBoundary>
          </>
        )
  );
};
