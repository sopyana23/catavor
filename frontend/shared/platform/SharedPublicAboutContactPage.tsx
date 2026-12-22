import React from 'react';
import {
  Building2,
  Clock,
  Globe,
  HelpCircle,
  Layers,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { resolvePlatformIdentity } from './companyProfile';
import { useScrollToTopOnNavigation } from '../navigation/scrollToPageTop';

export interface SharedPublicAboutContactPageProps {
  mode: 'about' | 'contact';
  formFactor: 'desktop' | 'tablet' | 'mobile';
  platformSettings?: Record<string, string>;
  onNavigate?: (path: string) => void;
}

/**
 * Halaman publik Tentang Kami (/tentang-kami) dan Kontak Resmi (/kontak)
 * dengan tautan <a href> yang dapat dirayapi mesin pencari serta konsisten
 * di Desktop, Tablet, dan Mobile.
 */
export const SharedPublicAboutContactPage: React.FC<SharedPublicAboutContactPageProps> = ({
  mode,
  formFactor,
  platformSettings = {},
  onNavigate,
}) => {
  const isMobile = formFactor === 'mobile';
  const isDesktop = formFactor === 'desktop';
  const identity = resolvePlatformIdentity(platformSettings);

  useScrollToTopOnNavigation([mode], {
    skipInitial: false,
    respectHashOnInitial: false,
  });

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  const quickNavLinks: Array<{ href: string; label: string; Icon: typeof Building2 }> = [
    { href: '/tentang-kami', label: 'Tentang Kami', Icon: Building2 },
    { href: '/kontak', label: 'Kontak Resmi', Icon: Mail },
    { href: '/bantuan', label: 'Pusat Bantuan', Icon: HelpCircle },
    { href: '/terms', label: 'Syarat & Ketentuan', Icon: Scale },
    { href: '/privacy', label: 'Kebijakan Privasi', Icon: ShieldCheck },
  ];

  const cardStyle: React.CSSProperties = {
    borderRadius: isMobile ? '1rem' : '1.15rem',
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    padding: isMobile ? '1.15rem' : '1.5rem',
    boxShadow: '0 4px 18px rgba(15, 23, 42, 0.04)',
  };

  return (
    <main
      style={{
        maxWidth: isDesktop ? '1280px' : '900px',
        width: '100%',
        margin: '0 auto',
        padding: isMobile ? '1rem 0.9rem 4rem' : isDesktop ? '1.75rem 2rem 4rem' : '1.75rem 1.5rem 4rem',
        boxSizing: 'border-box',
        color: '#0f172a',
        fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        display: 'flex',
        flexDirection: 'column',
        gap: '1.15rem',
      }}
    >
      {/* Hero */}
      <section style={cardStyle}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.3rem 0.75rem',
            borderRadius: '999px',
            backgroundColor: '#eff6ff',
            color: '#1d4ed8',
            fontSize: '0.74rem',
            fontWeight: 700,
            marginBottom: '0.85rem',
          }}
        >
          {mode === 'about' ? <Building2 size={14} /> : <Mail size={14} />}
          <span>{mode === 'about' ? `Profil Resmi Platform ${identity.brandName}` : `Saluran Komunikasi Resmi ${identity.brandName}`}</span>
        </div>

        <h1
          style={{
            margin: '0 0 0.65rem 0',
            fontSize: isMobile ? '1.35rem' : '1.85rem',
            fontWeight: 800,
            color: '#0f172a',
            letterSpacing: '-0.02em',
            lineHeight: 1.25,
          }}
        >
          {mode === 'about'
            ? `Tentang ${identity.brandName} & Pengelola Platform`
            : `Hubungi Tim Layanan ${identity.brandName}`}
        </h1>

        <p style={{ margin: 0, fontSize: isMobile ? '0.86rem' : '0.96rem', color: '#475569', lineHeight: 1.65 }}>
          {mode === 'about'
            ? `${identity.brandName} adalah platform katalog digital terintegrasi yang dikelola oleh ${identity.companyName}. Kami membantu pelaku usaha, komunitas hobi, kreator produk digital, hingga penyedia jasa membangun etalase web profesional yang cepat diakses dari desktop, tablet, dan mobile.`
            : `Untuk pertanyaan mengenai layanan ${identity.brandName}, kemitraan bisnis, privasi data, pelaporan konten bermasalah, atau verifikasi transaksi resmi, Anda dapat menghubungi tim kami melalui saluran terverifikasi berikut.`}
        </p>
      </section>

      {mode === 'about' ? (
        <>
          {/* 3 Pillars */}
          <section
            style={{
              display: 'grid',
              gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, minmax(0, 1fr))',
              gap: '0.9rem',
            }}
          >
            {[
              {
                Icon: Layers,
                title: 'Katalog Multi-Sektor',
                desc: 'Mendukung spesifikasi terstruktur untuk produk fisik, kuliner, layanan jasa, produk digital, tanaman hias, fauna non-dilindungi, dan properti.',
              },
              {
                Icon: ShieldCheck,
                title: 'Tata Kelola & Keamanan',
                desc: 'Dilengkapi standar moderasi konten, kepatuhan perlindungan data pribadi, filter komoditas terlarang, serta sistem pelaporan publik.',
              },
              {
                Icon: Globe,
                title: 'Aksesibilitas Multi-Perangkat',
                desc: 'Antarmuka dibangun terpisah dan teroptimasi khusus untuk Desktop, Tablet, dan Mobile agar nyaman diakses pelanggan maupun pengelola toko.',
              },
            ].map((item) => {
              const Icon = item.Icon;
              return (
                <article key={item.title} style={cardStyle}>
                  <div
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '10px',
                      backgroundColor: '#eff6ff',
                      color: '#2563eb',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: '0.75rem',
                    }}
                  >
                    <Icon size={18} />
                  </div>
                  <h2 style={{ margin: '0 0 0.45rem 0', fontSize: '0.98rem', fontWeight: 800, color: '#0f172a' }}>
                    {item.title}
                  </h2>
                  <p style={{ margin: 0, fontSize: '0.84rem', color: '#475569', lineHeight: 1.6 }}>
                    {item.desc}
                  </p>
                </article>
              );
            })}
          </section>

          {/* Entity & Transparency */}
          <section style={cardStyle}>
            <h2 style={{ margin: '0 0 0.85rem 0', fontSize: '1.08rem', fontWeight: 800, color: '#0f172a' }}>
              Identitas Penyelenggara &amp; Kepatuhan Hukum
            </h2>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))',
                gap: '0.85rem',
              }}
            >
              <div style={{ padding: '0.85rem', borderRadius: '0.75rem', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 600 }}>Badan Pengelola</div>
                <div style={{ fontSize: '0.92rem', color: '#0f172a', fontWeight: 800, marginTop: '0.2rem' }}>{identity.companyName}</div>
                <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '0.25rem' }}>
                  Yurisdiksi: {identity.legalJurisdiction}
                </div>
              </div>
              <div style={{ padding: '0.85rem', borderRadius: '0.75rem', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 600 }}>Komunikasi &amp; Operasional</div>
                <div style={{ fontSize: '0.88rem', color: '#0f172a', fontWeight: 700, marginTop: '0.2rem', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.25rem' }}>
                  <span>Email:</span>{' '}
                  <a
                    href={`mailto:${identity.officialEmail}`}
                    style={{ color: '#1d4ed8', textDecoration: 'none', minHeight: '44px', display: 'inline-flex', alignItems: 'center' }}
                  >
                    {identity.officialEmail}
                  </a>
                </div>
                <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '0.25rem' }}>
                  {identity.companyOperationalHours || 'Senin - Jumat, 09:00 - 17:00 WIB'}
                </div>
              </div>
            </div>
            {identity.companyAddress && (
              <div style={{ marginTop: '0.85rem', fontSize: '0.84rem', color: '#475569', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <MapPin size={15} color="#2563eb" style={{ flexShrink: 0 }} />
                <span>Alamat Operasional: {identity.companyAddress}</span>
              </div>
            )}
          </section>
        </>
      ) : (
        /* Contact Mode */
        <section
          style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))',
            gap: '0.9rem',
          }}
        >
          <div style={cardStyle}>
            <h2 style={{ margin: '0 0 0.9rem 0', fontSize: '1.02rem', fontWeight: 800, color: '#0f172a' }}>
              Kanal Dukungan Resmi
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <a
                href={`mailto:${identity.officialEmail}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  padding: '0.85rem',
                  borderRadius: '0.75rem',
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  color: '#0f172a',
                  textDecoration: 'none',
                  minHeight: '44px',
                }}
              >
                <Mail size={18} color="#2563eb" style={{ flexShrink: 0 }} />
                <div>
                  <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 600 }}>Email Dukungan &amp; Legal</div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#1d4ed8' }}>{identity.officialEmail}</div>
                </div>
              </a>

              {identity.officialWhatsappDigits && (
                <a
                  href={`https://wa.me/${identity.officialWhatsappDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                    padding: '0.85rem',
                    borderRadius: '0.75rem',
                    backgroundColor: '#f0fdf4',
                    border: '1px solid #bbf7d0',
                    color: '#0f172a',
                    textDecoration: 'none',
                    minHeight: '44px',
                  }}
                >
                  <MessageCircle size={18} color="#16a34a" style={{ flexShrink: 0 }} />
                  <div>
                    <div style={{ fontSize: '0.74rem', color: '#166534', fontWeight: 600 }}>WhatsApp Resmi</div>
                    <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#166534' }}>{identity.officialWhatsappFormatted}</div>
                  </div>
                </a>
              )}

              {identity.companyPhone && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                    padding: '0.85rem',
                    borderRadius: '0.75rem',
                    backgroundColor: '#f8fafc',
                    border: '1px solid #e2e8f0',
                  }}
                >
                  <Phone size={18} color="#475569" style={{ flexShrink: 0 }} />
                  <div>
                    <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 600 }}>Telepon Kantor</div>
                    <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0f172a' }}>{identity.companyPhone}</div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div style={cardStyle}>
            <h2 style={{ margin: '0 0 0.9rem 0', fontSize: '1.02rem', fontWeight: 800, color: '#0f172a' }}>
              Informasi Operasional &amp; Entitas
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', fontSize: '0.85rem', color: '#475569' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem' }}>
                <Building2 size={17} color="#2563eb" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <strong style={{ color: '#0f172a', display: 'block' }}>{identity.companyName}</strong>
                  <span>Yurisdiksi: {identity.legalJurisdiction}</span>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem' }}>
                <Clock size={17} color="#2563eb" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <strong style={{ color: '#0f172a', display: 'block' }}>Jam Layanan</strong>
                  <span>{identity.companyOperationalHours || 'Senin - Jumat, 09:00 - 17:00 WIB'}</span>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem' }}>
                <MapPin size={17} color="#2563eb" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <strong style={{ color: '#0f172a', display: 'block' }}>Lokasi Operasional</strong>
                  <span>{identity.companyAddress || 'Indonesia (Layanan Katalog Digital Terpusat)'}</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Cross-page Crawlable Navigation Links */}
      <nav aria-label="Tautan Halaman Informasi Platform" style={cardStyle}>
        <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b', marginBottom: '0.65rem' }}>
          Dokumen &amp; Halaman Informasi Terkait
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
          {quickNavLinks.map((lnk) => {
            const Icon = lnk.Icon;
            const active =
              (mode === 'about' && lnk.href === '/tentang-kami') ||
              (mode === 'contact' && lnk.href === '/kontak');
            return (
              <a
                key={lnk.href}
                href={lnk.href}
                onClick={(e) => handleLinkClick(e, lnk.href)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  minHeight: '44px',
                  padding: '0.45rem 0.85rem',
                  borderRadius: '0.6rem',
                  border: active ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                  backgroundColor: active ? '#eff6ff' : '#f8fafc',
                  color: active ? '#1d4ed8' : '#334155',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  textDecoration: 'none',
                }}
              >
                <Icon size={14} />
                <span>{lnk.label}</span>
              </a>
            );
          })}
        </div>
      </nav>
    </main>
  );
};
