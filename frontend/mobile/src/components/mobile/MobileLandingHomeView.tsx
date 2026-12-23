import { CookiePreferences } from '../../../../shared/monetization/CookiePreferences';
import { TransactionGuide } from '../../../../shared/landing/TransactionGuide';
import { normalizeQuickWANumber } from '../../../../shared/whatsapp/quickStoreWhatsApp';
import { CATALOG_TYPES_INFO, LANDING_FAQS } from '../../constants/landingConstants';
import React from 'react';
import { Sparkles, Zap, Layers, MessageCircle, ShieldCheck, Scale, ArrowRight, Palette, PackageCheck, Globe, BadgeCheck, ExternalLink, Lightbulb, Calendar, Star, Check, X, CheckCheck, Crown, ChevronDown } from 'lucide-react';
import { scrollToStickyAnchor } from '../../../../shared/navigation/scrollAnchor';
import { type DynamicSubscriptionPlan, resolvePlanPricing, resolvePlanHighlight, getPlanFeaturesList } from '../../../../shared/subscription/planHelpers';
import { PlanPriceDisplay } from '../../../../shared/subscription/PlanPricingBadge';
import { interpolatePlatformText } from '../../../../shared/platform/companyProfile';
import { PublicFeaturedShowcase } from '../../../../shared/monetization/PublicFeaturedShowcase';

export interface MobileLandingHomeViewProps {
  ctx: Record<string, any>;
}

export const MobileLandingHomeView: React.FC<MobileLandingHomeViewProps> = ({ ctx }) => {
  const {
    dynamicFaqs,
    expandedFaq,
    getCleanDomain,
    handleLandingPlanSelect,
    handleSafeExternalRedirect,
    mobileIdentity,
    platformSettings,
    portalTab,
    resolveSafeRekberHref,
    setExpandedFaq,
    setPortalTab,
    setShowMobilePortalMenu,
    subscriptionPlans,
  } = ctx;
  const safeRekberHref = resolveSafeRekberHref(platformSettings.rekber_website_url);
  const renderMobileFooter = () => (
    <footer style={{
      borderTop: '1px solid #e2e8f0',
      padding: '2.25rem 1rem 2.5rem 1rem',
      background: '#ffffff',
      marginTop: '3rem',
      textAlign: 'center',
      position: 'relative',
      zIndex: 20
    }}>
      <div className="container" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', maxWidth: '480px', margin: '0 auto' }}>

        {/* Brand & Badge Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{
            fontSize: '1.15rem',
            fontWeight: 900,
            color: '#0f172a',
            letterSpacing: '-0.02em',
            fontFamily: "'Plus Jakarta Sans', sans-serif"
          }}>
            {mobileIdentity.brandName}
          </span>
          <span style={{
            fontSize: '0.62rem',
            fontWeight: 800,
            padding: '0.15rem 0.55rem',
            borderRadius: '999px',
            background: '#eff6ff',
            color: '#1d4ed8',
            border: '1px solid #bfdbfe',
            letterSpacing: '0.04em',
            textTransform: 'uppercase'
          }}>
            Katalog &amp; Biolink
          </span>
        </div>

        {/* Clean Interactive Policy & Info Links */}
        <nav aria-label="Tautan Footer Platform" style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexWrap: 'wrap',
          gap: '0.25rem 0.6rem',
          fontSize: '0.74rem',
          color: '#64748b',
          margin: '0.2rem 0'
        }}>
          {[
            { href: '/tentang-kami', tab: 'about' as const, label: 'Tentang Kami' },
            { href: '/kontak', tab: 'contact' as const, label: 'Kontak' },
            { href: '/bantuan', tab: 'help' as const, label: 'Pusat Bantuan' },
            { href: '/terms', tab: 'terms' as const, label: 'Syarat & Ketentuan' },
            { href: '/privacy', tab: 'privacy' as const, label: 'Kebijakan Privasi' },
            { href: '/acceptable-use', tab: 'acceptable_use' as const, label: 'Ketentuan Penggunaan' },
          ].map((item, idx) => (
            <React.Fragment key={item.href}>
              {idx > 0 && <span style={{ color: '#cbd5e1', fontSize: '0.6rem' }} aria-hidden="true">•</span>}
              <a
                href={item.href}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  e.stopPropagation();
                  setPortalTab(item.tab);
                  window.scrollTo({ top: 0, behavior: 'auto' });
                }}
                style={{
                  color: '#475569',
                  textDecoration: 'none',
                  fontWeight: 600,
                  padding: '0.35rem 0.45rem',
                  minWidth: '44px',
                  minHeight: '44px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '0.35rem',
                  fontSize: '0.74rem'
                }}
              >
                {item.label}
              </a>
            </React.Fragment>
          ))}
          <CookiePreferences />
        </nav>

        {/* Copyright & Company Identity notice */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', marginTop: '0.4rem' }}>
          <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>
            {mobileIdentity.copyrightText}
          </div>
          {(mobileIdentity.companyName || mobileIdentity.companyAddress) && (
            <div style={{ fontSize: '0.68rem', color: '#64748b', lineHeight: 1.4 }}>
              {[mobileIdentity.companyName, mobileIdentity.companyAddress].filter(Boolean).join(' • ')}
            </div>
          )}
        </div>

      </div>
    </footer>
  );
  return (
    <>
      {portalTab === 'home' && (
            <>
              <main style={{ padding: '2rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '3rem' }}>
                {/* HERO SECTION MOBILE (SIMPLIFIED & CLEAN) */}
                <div style={{ textAlign: 'center', paddingTop: '0.5rem' }}>
                  <div className="hero-pill-badge-clean" style={{ marginBottom: '1rem', display: 'inline-flex' }}>
                    <Sparkles size={12} />
                    <span>Katalog Digital &amp; Biolink Usaha Mandiri</span>
                  </div>

                  <h1 style={{ fontSize: '2.25rem', fontWeight: 900, lineHeight: 1.18, letterSpacing: '-0.03em', marginBottom: '0.85rem', color: '#0f172a' }}>
                    Katalog Interaktif untuk <span style={{ color: '#2563eb' }}>Segala Jenis Usaha</span>
                  </h1>

                  <p style={{ fontSize: '0.88rem', color: '#475569', lineHeight: 1.6, marginBottom: '1.5rem' }}>
                    Gantikan buku menu fisik atau PDF kaku dengan link katalog web responsif yang terhubung langsung ke WhatsApp tanpa potongan komisi.
                  </p>

                  {/* Mobile Value Pills */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.4rem', marginBottom: '1.75rem' }}>
                    <span className="hero-value-pill-clean"><Zap size={12} style={{ color: '#2563eb' }} /> 60 Detik Siap</span>
                    <span className="hero-value-pill-clean"><Layers size={12} style={{ color: '#2563eb' }} /> 8 Format Katalog</span>
                    <span className="hero-value-pill-clean"><MessageCircle size={12} style={{ color: '#16a34a' }} /> WhatsApp Direct</span>
                    <span className="hero-value-pill-clean"><ShieldCheck size={12} style={{ color: '#2563eb' }} /> Rekber Syariah</span>
                    <span className="hero-value-pill-clean"><Scale size={12} style={{ color: '#2563eb' }} /> 0% Komisi</span>
                  </div>

                  {/* Primary CTA Buttons */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  <button className="btn-portal-primary" style={{ padding: '0.85rem', fontSize: '0.88rem', fontWeight: 800, justifyContent: 'center' }} onClick={() => handleLandingPlanSelect('free')}>
                      <span>Mulai Buat Katalog — Gratis</span>
                      <ArrowRight size={16} />
                    </button>
                    <a
                      href="#catalog-types-mobile"
                      className="btn-portal-secondary"
                      style={{ padding: '0.8rem', fontSize: '0.84rem', justifyContent: 'center', textDecoration: 'none' }}
                      onClick={(e) => {
                        e.preventDefault();
                        setShowMobilePortalMenu(false);
                        requestAnimationFrame(() => {
                          scrollToStickyAnchor({
                            sectionId: 'catalog-types-mobile',
                            headerSelectorOrEl: '.portal-mobile-header',
                            breathingGapPx: 20,
                          });
                        });
                      }}
                    >
                      <span>Lihat 8 Tipe Katalog</span>
                    </a>
                  </div>
                </div>

                {/* 8 SPESIALISASI FORMAT KATALOG MOBILE */}
                <div id="catalog-types-mobile" style={{ scrollMarginTop: '5rem' }}>
                  <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#2563eb', textTransform: 'uppercase', letterSpacing: '0.05em' }}>8 Spesialisasi Format</span>
                    <h2 style={{ fontSize: '1.65rem', fontWeight: 900, marginTop: '0.25rem', color: '#0f172a' }}>
                      Katalog untuk Segala Industri
                    </h2>
                    <p style={{ color: '#64748b', fontSize: '0.78rem', marginTop: '0.35rem', lineHeight: 1.45 }}>
                      Setiap jenis usaha memiliki formulir atribut khusus yang relevan dengan spesifikasi produk atau layanan Anda.
                    </p>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    {CATALOG_TYPES_INFO.map((cat) => {
                      const IconCmp = cat.icon;
                      return (
                        <div
                          key={cat.id}
                          className="portal-card"
                          style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.65rem', borderRadius: '0.85rem', border: '1px solid #e2e8f0', background: '#ffffff' }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                            <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: cat.bgColor, border: `1px solid ${cat.borderColor}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: cat.color, flexShrink: 0 }}>
                              <IconCmp size={18} />
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a' }}>{cat.name}</div>
                              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: cat.color }}>{cat.tagline}</div>
                            </div>
                          </div>

                          <p style={{ fontSize: '0.76rem', color: '#475569', margin: 0, lineHeight: 1.45 }}>
                            {cat.description}
                          </p>

                          <div style={{ fontSize: '0.7rem', color: '#64748b', paddingTop: '0.45rem', borderTop: '1px solid #f1f5f9' }}>
                            <strong style={{ color: '#334155' }}>Contoh:</strong> {cat.examples}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* VALUE PILLARS MOBILE */}
                <div id="features-mobile" style={{ scrollMarginTop: '5rem' }}>
                  <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#2563eb', textTransform: 'uppercase' }}>Keunggulan Utama</span>
                    <h2 style={{ fontSize: '1.65rem', fontWeight: 900, marginTop: '0.25rem', color: '#0f172a' }}>
                      Kenapa Pilih Catavor?
                    </h2>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                    <div className="portal-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#eff6ff', border: '1px solid #bfdbfe', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563eb' }}>
                        <Layers size={18} />
                      </div>
                      <h4 style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>8 Format Katalog</h4>
                      <p style={{ fontSize: '0.7rem', color: '#64748b', margin: 0, lineHeight: 1.4 }}>Formulir spesifik untuk barang, kuliner, jasa, flora, fauna, digital, properti &amp; otomotif.</p>
                    </div>
                    <div className="portal-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#f0fdf4', border: '1px solid #bbf7d0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#16a34a' }}>
                        <MessageCircle size={18} />
                      </div>
                      <h4 style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>Pesanan WhatsApp</h4>
                      <p style={{ fontSize: '0.7rem', color: '#64748b', margin: 0, lineHeight: 1.4 }}>Format chat rapi otomatis berisi nama produk, rincian varian &amp; harga.</p>
                    </div>
                    <div className="portal-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#fef3c7', border: '1px solid #fde68a', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#d97706' }}>
                        <Palette size={18} />
                      </div>
                      <h4 style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>Kustomisasi Tema</h4>
                      <p style={{ fontSize: '0.7rem', color: '#64748b', margin: 0, lineHeight: 1.4 }}>Pilihan palet tema, foto profil toko, deskripsi dan tautan medsos.</p>
                    </div>
                    <div className="portal-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#faf5ff', border: '1px solid #e9d5ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7c3aed' }}>
                        <PackageCheck size={18} />
                      </div>
                      <h4 style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>Dashboard Multi-Item</h4>
                      <p style={{ fontSize: '0.7rem', color: '#64748b', margin: 0, lineHeight: 1.4 }}>Kelola produk, status ketersediaan &amp; kompresi WebP dari satu panel.</p>
                    </div>
                    <div className="portal-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#ecfeff', border: '1px solid #a5f3fc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0891b2' }}>
                        <ShieldCheck size={18} />
                      </div>
                      <h4 style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>0% Biaya Komisi</h4>
                      <p style={{ fontSize: '0.7rem', color: '#64748b', margin: 0, lineHeight: 1.4 }}>Seluruh keuntungan penjualan dari pembeli 100% milik pengelola usaha.</p>
                    </div>
                    <div className="portal-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#fff1f2', border: '1px solid #fecdd3', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#e11d48' }}>
                        <Globe size={18} />
                      </div>
                      <h4 style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>Biolink Toko Mandiri</h4>
                      <p style={{ fontSize: '0.7rem', color: '#64748b', margin: 0, lineHeight: 1.4 }}>Alamat katalog kustom (catavor.com/nama-usaha) ringan &amp; cepat diakses.</p>
                    </div>
                  </div>
                </div>

                {/* HOW IT WORKS MOBILE */}
                <div id="steps-mobile" style={{ scrollMarginTop: '5rem' }}>
                  <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#2563eb', textTransform: 'uppercase' }}>Cara Kerja</span>
                    <h2 style={{ fontSize: '1.65rem', fontWeight: 900, marginTop: '0.25rem', color: '#0f172a' }}>
                      3 Langkah Mudah
                    </h2>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    <div className="portal-card" style={{ padding: '1rem', display: 'flex', gap: '0.85rem', alignItems: 'center' }}>
                      <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: '#2563eb', color: '#ffffff', fontWeight: 900, fontSize: '0.95rem', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>1</div>
                      <div>
                        <h4 style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.15rem 0' }}>Klaim Tautan Katalog</h4>
                        <p style={{ fontSize: '0.73rem', color: '#64748b', margin: 0, lineHeight: 1.35 }}>Daftar akun &amp; klaim link unik catavor.com/namabisnis.</p>
                      </div>
                    </div>
                    <div className="portal-card" style={{ padding: '1rem', display: 'flex', gap: '0.85rem', alignItems: 'center' }}>
                      <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: '#2563eb', color: '#ffffff', fontWeight: 900, fontSize: '0.95rem', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>2</div>
                      <div>
                        <h4 style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.15rem 0' }}>Upload Foto &amp; Atur Harga</h4>
                        <p style={{ fontSize: '0.73rem', color: '#64748b', margin: 0, lineHeight: 1.35 }}>Unggah produk, varian harga, &amp; jam operasional bisnis.</p>
                      </div>
                    </div>
                    <div className="portal-card" style={{ padding: '1rem', display: 'flex', gap: '0.85rem', alignItems: 'center' }}>
                      <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: '#2563eb', color: '#ffffff', fontWeight: 900, fontSize: '0.95rem', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>3</div>
                      <div>
                        <h4 style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.15rem 0' }}>Bagikan Biolink Katalog</h4>
                        <p style={{ fontSize: '0.73rem', color: '#64748b', margin: 0, lineHeight: 1.35 }}>Pasang link di bio medsos &amp; terima pesanan WhatsApp / Rekber.</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* MITRA RESMI REKBER & TRANSAKSI AMAN ESCROW MOBILE */}
                {platformSettings.rekber_enabled !== '0' && platformSettings.rekber_enabled !== 'false' && (
                  <div id="escrow-partner-mobile" style={{ scrollMarginTop: '5rem' }}>
                    <TransactionGuide partner={platformSettings.rekber_partner_name}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0', padding: '0.3rem 0.8rem', borderRadius: '999px', fontSize: '0.68rem', fontWeight: 800, marginBottom: '0.65rem' }}>
                        <ShieldCheck size={14} style={{ color: '#166534' }} />
                        <span>Kemitraan Resmi &amp; Escrow Terpercaya</span>
                      </div>
                      <h2 style={{ fontSize: '1.55rem', fontWeight: 900, color: '#0f172a', margin: '0 0 0.4rem 0', letterSpacing: '-0.02em', lineHeight: 1.3 }}>
                        Belanja Tenang Bersama <span style={{ color: '#2563eb' }}>{platformSettings.rekber_partner_name || 'Rekber Syariah'}</span>
                      </h2>
                      <p style={{ fontSize: '0.78rem', color: '#64748b', margin: 0, lineHeight: 1.5 }}>
                        Platform {mobileIdentity.brandName} bekerja sama resmi dengan <strong>{platformSettings.rekber_partner_name || 'Rekber Syariah'}</strong> ({getCleanDomain(platformSettings.rekber_website_url)}) untuk proteksi transaksi anti-penipuan 100% bebas riba.
                      </p>
                    </div>

                    {/* Partner Card Mobile */}
                    <div className="portal-card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem', background: 'linear-gradient(180deg, #f8fafc 0%, #ffffff 100%)', border: '1.5px solid #bfdbfe', borderRadius: '1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        {platformSettings.rekber_logo_url ? (
                          <div style={{
                            width: '42px',
                            height: '42px',
                            borderRadius: '10px',
                            background: '#ffffff',
                            border: '1.5px solid #bfdbfe',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            padding: '3px',
                            boxShadow: '0 2px 8px rgba(37, 99, 235, 0.1)',
                            overflow: 'hidden'
                          }}>
                            <img
                              src={platformSettings.rekber_logo_url}
                              alt={platformSettings.rekber_partner_name || 'Mitra Rekber'}
                              width={32}
                              height={32}
                              loading="lazy"
                              decoding="async"
                              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                            />
                          </div>
                        ) : (
                          <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <BadgeCheck size={20} />
                          </div>
                        )}
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <h4 style={{ fontSize: '1.05rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
                              {platformSettings.rekber_partner_name || 'Rekber Syariah'}
                            </h4>
                            <span style={{ fontSize: '0.6rem', fontWeight: 800, background: '#dcfce7', color: '#166534', padding: '0.1rem 0.35rem', borderRadius: '999px', border: '1px solid #bbf7d0' }}>
                              RESMI
                            </span>
                          </div>
                          <span style={{ fontSize: '0.72rem', color: '#2563eb', fontWeight: 700 }}>
                            Mitra Escrow Catavor • {getCleanDomain(platformSettings.rekber_website_url)}
                          </span>
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.5rem' }}>
                        <div style={{ padding: '0.65rem 0.75rem', background: '#ffffff', borderRadius: '0.65rem', border: '1px solid #e2e8f0' }}>
                          <div style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Format</div>
                          <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#0f172a' }}>Grup WA 3 Pihak</div>
                        </div>
                        <div style={{ padding: '0.65rem 0.75rem', background: '#ffffff', borderRadius: '0.65rem', border: '1px solid #e2e8f0' }}>
                          <div style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Prinsip</div>
                          <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#15803d' }}>Bebas Riba &amp; Adil</div>
                        </div>
                      </div>

                      {/* Contact Info */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', background: '#ffffff', padding: '0.85rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', fontSize: '0.75rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ color: '#64748b', fontWeight: 600 }}>Web Mitra:</span>
                          <a href={safeRekberHref} target="_blank" rel="noopener noreferrer" onClick={(e) => handleSafeExternalRedirect(safeRekberHref, e)} style={{ color: '#1d4ed8', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.25rem', textDecoration: 'none', minHeight: '44px' }}>
                            <span>{getCleanDomain(platformSettings.rekber_website_url)}</span>
                            <ExternalLink size={12} />
                          </a>
                        </div>
                        <div style={{ height: '1px', backgroundColor: '#f1f5f9' }} />
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ color: '#64748b', fontWeight: 600 }}>WhatsApp Admin:</span>
                          <a href={`https://wa.me/${normalizeQuickWANumber(platformSettings.rekber_wa_number || '62811220227')}`} target="_blank" rel="noopener noreferrer" style={{ color: '#15803d', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.25rem', textDecoration: 'none', minHeight: '44px' }}>
                            <MessageCircle size={13} />
                            <span>+{normalizeQuickWANumber(platformSettings.rekber_wa_number || '62811220227')}</span>
                          </a>
                        </div>
                      </div>

                      {/* Actions */}
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <a
                          href={safeRekberHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => handleSafeExternalRedirect(safeRekberHref, e)}
                          className="btn-portal-secondary"
                          style={{ flex: 1, minHeight: '44px', padding: '0.55rem', fontSize: '0.75rem', fontWeight: 700, borderRadius: '0.55rem', justifyContent: 'center', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                        >
                          <ExternalLink size={13} />
                          <span>Situs Web</span>
                        </a>
                        <a
                          href={`https://wa.me/${normalizeQuickWANumber(platformSettings.rekber_wa_number || '62811220227')}?text=${encodeURIComponent('Halo Admin Rekber Syariah, saya ingin berkonsultasi mengenai transaksi pembelian barang melalui platform Catavor.')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-portal-primary"
                          style={{ flex: 1, minHeight: '44px', padding: '0.55rem', fontSize: '0.75rem', fontWeight: 800, borderRadius: '0.55rem', justifyContent: 'center', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', backgroundColor: '#15803d', backgroundImage: 'none', color: '#ffffff' }}
                        >
                          <MessageCircle size={13} />
                          <span>Chat Rekber</span>
                        </a>
                      </div>
                    </div>

                    {/* What is Rekber Card Mobile */}
                    <div className="portal-card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem', background: '#ffffff', borderRadius: '1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <Scale size={18} />
                        </div>
                        <h4 style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                          Kenapa Ada Fitur Rekber?
                        </h4>
                      </div>
                      <p style={{ fontSize: '0.76rem', color: '#475569', lineHeight: 1.5, margin: 0 }}>
                        Catavor membebaskan 0% komisi penjualan. Demi menjembatani transaksi antar kota tanpa rasa takut tertipu, dana pembeli ditahan aman di escrow {platformSettings.rekber_partner_name || 'Rekber Syariah'} sampai pesanan tiba dan dicek pembeli.
                      </p>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', borderTop: '1px solid #f1f5f9', paddingTop: '0.75rem' }}>
                        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
                          <div style={{ width: '22px', height: '22px', borderRadius: '6px', background: '#2563eb', color: '#ffffff', fontSize: '0.72rem', fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>1</div>
                          <div style={{ fontSize: '0.74rem', color: '#334155', lineHeight: 1.4 }}>
                            <strong>Pilih Produk:</strong> Klik tombol Rekber di produk atau minta penjual memproses via Rekber.
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
                          <div style={{ width: '22px', height: '22px', borderRadius: '6px', background: '#2563eb', color: '#ffffff', fontSize: '0.72rem', fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>2</div>
                          <div style={{ fontSize: '0.74rem', color: '#334155', lineHeight: 1.4 }}>
                            <strong>Grup WA 3 Pihak:</strong> Admin resmi rekber membuat grup bersama Pembeli &amp; Penjual.
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
                          <div style={{ width: '22px', height: '22px', borderRadius: '6px', background: '#2563eb', color: '#ffffff', fontSize: '0.72rem', fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>3</div>
                          <div style={{ fontSize: '0.74rem', color: '#334155', lineHeight: 1.4 }}>
                            <strong>Transfer &amp; Kirim:</strong> Pembeli transfer ke rekening escrow resmi, lalu Penjual mengirimkan barang.
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
                          <div style={{ width: '22px', height: '22px', borderRadius: '6px', backgroundColor: '#15803d', color: '#ffffff', fontSize: '0.72rem', fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>4</div>
                          <div style={{ fontSize: '0.74rem', color: '#334155', lineHeight: 1.4 }}>
                            <strong>Verifikasi &amp; Cair:</strong> Pembeli cek barang. Setelah disetujui, dana langsung dicairkan ke Penjual.
                          </div>
                        </div>
                      </div>

                      {/* Buyer tips callout */}
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', padding: '0.75rem', borderRadius: '0.75rem', background: '#eff6ff', border: '1px solid #bfdbfe', fontSize: '0.72rem', color: '#1e3a8a', lineHeight: 1.45 }}>
                        <Lightbulb size={15} style={{ color: '#2563eb', flexShrink: 0, marginTop: '0.1rem' }} />
                        <div>
                          <div style={{ fontWeight: 800, marginBottom: '0.2rem' }}>Belum ada tombol Rekber di toko penjual?</div>
                          Minta santun via chat WhatsApp penjual: <em>&ldquo;Halo kak, apakah pesanan ini bisa melalui mitra resmi Rekber Syariah ({getCleanDomain(platformSettings.rekber_website_url)}) agar lebih aman?&rdquo;</em>
                        </div>
                      </div>
                    </div>
                      </div>
                    </TransactionGuide>
                  </div>
                )}

                {/* PRICING SECTION MOBILE */}
                <div id="pricing-mobile" style={{ scrollMarginTop: '5rem' }}>
                  <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#2563eb', textTransform: 'uppercase' }}>Pilihan Paket</span>
                    <h2 style={{ fontSize: '1.65rem', fontWeight: 900, marginTop: '0.25rem', color: '#0f172a' }}>
                      Paket Bisnis Sesuai Kebutuhan
                    </h2>

                    {/* Monthly Billing Indicator (Monthly Only) */}
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.35rem 0.85rem', borderRadius: '999px', background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', fontSize: '0.75rem', fontWeight: 700, marginTop: '0.75rem' }}>
                      <Calendar size={13} />
                      <span>Tagihan Bulanan (1 Bulan)</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    {/* Free Card Mobile */}
                  {(() => {
                    const freePlan: Partial<DynamicSubscriptionPlan> = subscriptionPlans.find((p: any) => p.code === 'free') || {
                      code: 'free', name: 'Gratis (Free)', badge_label: 'Pemula', description: 'Cocok untuk usaha rintisan yang baru memulai digitalisasi produk.', price_monthly: 0, max_items: 15, storage_limit_bytes: 100 * 1024 * 1024, max_images_per_item: 10, has_custom_domain: false, has_verified_badge: false, has_priority_search: false, has_priority_support: false
                    };
                    const starterPlan: Partial<DynamicSubscriptionPlan> = subscriptionPlans.find((p: any) => p.code === 'pro_starter') || {
                      code: 'pro_starter', name: 'Pro Starter', badge_label: 'POPULER', description: 'Untuk toko aktif & UKM berkembang dengan kuota item besar.', price_monthly: 30000, max_items: 150, storage_limit_bytes: 2 * 1024 * 1024 * 1024, max_images_per_item: 10, has_custom_domain: false, has_verified_badge: true, has_priority_search: true, has_priority_support: false, is_highlighted: true
                    };
                    const bizPlan: Partial<DynamicSubscriptionPlan> = subscriptionPlans.find((p: any) => p.code === 'pro_business') || {
                      code: 'pro_business', name: 'Pro Bisnis', badge_label: 'UNLIMITED + DOMAIN', description: 'Solusi terlengkap dengan postingan tak terbatas dan custom domain.', price_monthly: 129000, max_items: -1, storage_limit_bytes: 10 * 1024 * 1024 * 1024, max_images_per_item: 10, has_custom_domain: true, has_verified_badge: true, has_priority_search: true, has_priority_support: true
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
                    <div className="portal-card" data-plan-code="free" data-highlighted={freeHL.isHighlighted ? 'true' : 'false'} style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem', border: freeHL.borderStyle, background: freeHL.surfaceBg, boxShadow: freeHL.glowShadow, position: 'relative' }}>
                      {freeHL.isHighlighted && (
                        <div data-highlight-badge="free" style={{ position: 'absolute', top: '-8px', right: '12px', background: freeHL.badgeBg, color: freeHL.badgeTextColor, fontSize: '0.55rem', fontWeight: 900, padding: '0.12rem 0.5rem', borderRadius: '999px', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', textTransform: 'uppercase' }}>
                          <Star size={10} /> <span>{freeHL.badgeText}</span>
                        </div>
                      )}
                      <div>
                        <div style={{ fontSize: '0.75rem', fontWeight: 800, color: freeHL.isHighlighted ? freeHL.accentColor : '#64748b', textTransform: 'uppercase' }}>{freePlan.name || 'Gratis (Free)'}</div>
                        <div style={{ margin: '0.25rem 0' }}>
                          <PlanPriceDisplay
                            plan={freePlan}
                            accentColor={freeHL.isHighlighted ? freeHL.accentColor : '#0f172a'}
                            priceColor="#0f172a"
                            mutedColor="#64748b"
                            size="md"
                            periodLabel={freePricing.effectivePrice > 0 ? '/ bulan' : '/ selamanya'}
                            freeLabel="Rp 0"
                          />
                        </div>
                        {freePlan.description && (
                          <p style={{ fontSize: '0.74rem', color: '#64748b', margin: '0.3rem 0 0 0', lineHeight: 1.45 }}>
                            {freePlan.description}
                          </p>
                        )}
                      </div>
                      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.76rem', color: '#334155' }}>
                        {freeFeatures.map((feat, idx) => (
                          <li key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: feat.included ? '#334155' : '#64748b' }}>
                            {feat.included ? <Check size={14} color="#15803d" /> : <X size={14} color="#64748b" />}
                            <span style={{ fontWeight: feat.highlight ? 700 : 400 }}>{feat.label}</span>
                          </li>
                        ))}
                      </ul>
                    <button
                        className={freeHL.isHighlighted ? 'btn-portal-primary' : 'btn-portal-secondary'}
                        style={{ minHeight: '44px', padding: '0.7rem', fontSize: '0.8rem', justifyContent: 'center', fontWeight: 700, ...(freeHL.isHighlighted ? { background: freeHL.badgeBg, color: freeHL.badgeTextColor } : {}) }}
                        onClick={() => handleLandingPlanSelect('free')}
                      >
                        <span>Daftar {freePlan.name || 'Gratis'} Sekarang</span>
                        {freeHL.isHighlighted && <ArrowRight size={14} />}
                      </button>
                    </div>

                    {/* Pro Starter Card Mobile */}
                    <div className="portal-card" data-plan-code="pro_starter" data-highlighted={starterHL.isHighlighted ? 'true' : 'false'} style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem', border: starterHL.borderStyle, background: starterHL.surfaceBg, boxShadow: starterHL.glowShadow, position: 'relative' }}>
                      {(starterHL.isHighlighted || Boolean(starterPlan.badge_label)) && (
                        <div data-highlight-badge="pro_starter" style={{ position: 'absolute', top: '-8px', right: '12px', background: starterHL.isHighlighted ? starterHL.badgeBg : '#f1f5f9', color: starterHL.isHighlighted ? starterHL.badgeTextColor : '#475569', border: starterHL.isHighlighted ? 'none' : '1px solid #cbd5e1', fontSize: '0.55rem', fontWeight: 900, padding: '0.12rem 0.5rem', borderRadius: '999px', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', textTransform: 'uppercase' }}>
                          {starterHL.isHighlighted && <Star size={10} />}
                          <span>{starterHL.isHighlighted ? starterHL.badgeText : starterPlan.badge_label}</span>
                        </div>
                      )}
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#0369a1', textTransform: 'uppercase' }}>{starterPlan.name || 'Pro Starter'}</span>
                        </div>
                        <div style={{ margin: '0.25rem 0' }}>
                          <PlanPriceDisplay
                            plan={starterPlan}
                            accentColor="#0369a1"
                            priceColor="#0f172a"
                            mutedColor="#64748b"
                            size="md"
                            periodLabel={starterPricing.effectivePrice > 0 ? '/ bulan' : ''}
                          />
                        </div>
                        {starterPlan.description && (
                          <p style={{ fontSize: '0.74rem', color: '#64748b', margin: '0.3rem 0 0 0', lineHeight: 1.45 }}>
                            {starterPlan.description}
                          </p>
                        )}
                      </div>
                      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.76rem', color: '#0f172a' }}>
                        {starterFeatures.map((feat, idx) => (
                          <li key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: feat.included ? '#0f172a' : '#64748b' }}>
                            {feat.included ? <CheckCheck size={14} color="#0369a1" /> : <X size={14} color="#64748b" />}
                            <span style={{ fontWeight: feat.highlight ? 700 : 400 }}>{feat.label}</span>
                          </li>
                        ))}
                      </ul>
                    <button className="btn-portal-primary" style={{ minHeight: '44px', padding: '0.7rem', fontSize: '0.8rem', fontWeight: 800, justifyContent: 'center', backgroundColor: '#0369a1', backgroundImage: 'linear-gradient(135deg, #0369a1 0%, #075985 100%)', color: '#ffffff' }} onClick={() => handleLandingPlanSelect('pro_starter')}>
                        <span>Pilih {starterPlan.name || 'Pro Starter'}</span>
                        <ArrowRight size={14} />
                      </button>
                    </div>

                    {/* Pro Business Card Mobile */}
                    <div className="portal-card" data-plan-code="pro_business" data-highlighted={bizHL.isHighlighted ? 'true' : 'false'} style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem', border: bizHL.borderStyle, background: bizHL.surfaceBg, boxShadow: bizHL.glowShadow, position: 'relative' }}>
                      {(bizHL.isHighlighted || Boolean(bizPlan.badge_label)) && (
                        <div data-highlight-badge="pro_business" style={{ position: 'absolute', top: '-8px', right: '12px', background: bizHL.isHighlighted ? bizHL.badgeBg : '#f1f5f9', color: bizHL.isHighlighted ? bizHL.badgeTextColor : '#475569', border: bizHL.isHighlighted ? 'none' : '1px solid #cbd5e1', fontSize: '0.55rem', fontWeight: 900, padding: '0.12rem 0.5rem', borderRadius: '999px', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', textTransform: 'uppercase' }}>
                          <Crown size={10} /> <span>{bizHL.isHighlighted ? bizHL.badgeText : bizPlan.badge_label}</span>
                        </div>
                      )}
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#b45309', textTransform: 'uppercase' }}>{bizPlan.name || 'Pro Bisnis'}</span>
                        </div>
                        <div style={{ margin: '0.25rem 0' }}>
                          <PlanPriceDisplay
                            plan={bizPlan}
                            accentColor="#b45309"
                            priceColor="#0f172a"
                            mutedColor="#64748b"
                            size="md"
                            periodLabel={bizPricing.effectivePrice > 0 ? '/ bulan' : ''}
                          />
                        </div>
                        {bizPlan.description && (
                          <p style={{ fontSize: '0.74rem', color: '#64748b', margin: '0.3rem 0 0 0', lineHeight: 1.45 }}>
                            {bizPlan.description}
                          </p>
                        )}
                      </div>
                      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.76rem', color: '#0f172a' }}>
                        {bizFeatures.map((feat, idx) => (
                          <li key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: feat.included ? '#0f172a' : '#64748b' }}>
                            {feat.included ? <CheckCheck size={14} color="#b45309" /> : <X size={14} color="#64748b" />}
                            <span style={{ fontWeight: feat.highlight ? 700 : 400 }}>{feat.label}</span>
                          </li>
                        ))}
                      </ul>
                    <button className="btn-portal-primary" style={{ minHeight: '44px', padding: '0.7rem', fontSize: '0.8rem', fontWeight: 900, justifyContent: 'center', backgroundColor: '#f59e0b', backgroundImage: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', color: '#000000' }} onClick={() => handleLandingPlanSelect('pro_business')}>
                        <span>Pilih {bizPlan.name || 'Pro Bisnis'}</span>
                        <ArrowRight size={14} />
                      </button>
                    </div>
                      </>
                    );
                  })()}
                  </div>
                </div>
                {/* FAQ ACCORDION MOBILE */}
                <div id="faq-mobile" style={{ scrollMarginTop: '5rem' }}>
                  <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#2563eb', textTransform: 'uppercase' }}>Pusat Bantuan</span>
                    <h2 style={{ fontSize: '1.65rem', fontWeight: 900, marginTop: '0.25rem', color: '#0f172a' }}>
                      Pertanyaan Umum
                    </h2>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    {(dynamicFaqs.length > 0
                      ? dynamicFaqs
                      : LANDING_FAQS.map((f, i) => ({ id: i, question: f.q, answer: f.a, category: 'Umum', sort_order: i + 1, is_active: true }))
                    ).map((faq: any, idx: any) => {
                      const isOpen = expandedFaq === idx;
                      const questionText = interpolatePlatformText(faq.question, platformSettings);
                      const answerText = interpolatePlatformText(faq.answer, platformSettings);
                      return (
                        <div key={faq.id || idx} className={`faq-accordion-clean-mobile ${isOpen ? 'active' : ''}`}>
                          <div
                            onClick={() => setExpandedFaq(isOpen ? null : idx)}
                            style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                          >
                            <h4 style={{ fontSize: '0.84rem', fontWeight: 700, color: '#0f172a', margin: 0, flex: 1, paddingRight: '0.5rem' }}>
                              {questionText}
                            </h4>
                            <ChevronDown size={16} style={{ color: isOpen ? '#2563eb' : '#94a3b8', transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease', flexShrink: 0 }} />
                          </div>
                          {isOpen && (
                            <div style={{ padding: '0 1rem 1rem 1rem', fontSize: '0.76rem', color: '#475569', lineHeight: 1.55, borderTop: '1px solid #f1f5f9', paddingTop: '0.75rem' }}>
                              {answerText}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* MOBILE BOTTOM CTA */}
                <div style={{ padding: '2rem 1.25rem', borderRadius: '1.15rem', backgroundColor: '#1e3a8a', backgroundImage: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)', color: '#ffffff', textAlign: 'center' }}>
                  <h3 style={{ fontSize: '1.4rem', fontWeight: 900, color: '#ffffff', margin: '0 0 0.5rem 0' }}>
                    Mulai Digitalisasi Katalog Usaha Anda
                  </h3>
                  <p style={{ fontSize: '0.78rem', color: '#dbeafe', margin: '0 0 1.25rem 0', lineHeight: 1.45 }}>
                    Buat katalog digital profesional Anda dalam 60 detik. Gratis selamanya.
                  </p>
                <button className="btn-portal-secondary" style={{ padding: '0.8rem', fontSize: '0.85rem', fontWeight: 800, justifyContent: 'center', width: '100%', color: '#1d4ed8' }} onClick={() => handleLandingPlanSelect('free')}>
                    <span>Buat Katalog Sekarang</span>
                    <ArrowRight size={16} />
                  </button>
                </div>
                <PublicFeaturedShowcase device="mobile" />
              </main>

              {renderMobileFooter()}
            </>
          )}
    </>
  );
};

export default MobileLandingHomeView;
