import React from 'react';
import { CheckCircle2, Circle, ExternalLink, Globe, MapPin, MessageCircle, Palette, Sparkles, Store } from 'lucide-react';
import { resolveCoverObjectPosition } from '../../../shared/theme/storefrontThemeStudio';

export interface DesktopSettingsLivePreviewProps {
  settingsForm: any;
  settingsSlug: string;
  storeSlug: string | null;
  settingsSubTab: 'general' | 'contact' | 'about' | 'theme' | 'domain';
}

const THEME_SWATCHES: Record<string, { label: string; bg: string; primary: string; light?: boolean; serif?: boolean }> = {
  atelier: { label: 'Atelier Ivory', bg: '#faf6f0', primary: '#6b4226', light: true, serif: true },
  velvet: { label: 'Oxblood Velvet', bg: '#130b0f', primary: '#e0869a', serif: true },
  emerald: { label: 'Midnight Emerald', bg: '#080c14', primary: '#10b981' },
  nordic: { label: 'Midnight Slate', bg: '#0f141a', primary: '#5b7c99' },
  cyberpunk: { label: 'Cyberpunk Neon', bg: '#0b0716', primary: '#c084fc' },
  ocean: { label: 'Oceanic Azure', bg: '#081021', primary: '#3b82f6' },
  pastel: { label: 'Pastel Bloom', bg: '#f8fafc', primary: '#e11d48', light: true },
  sage: { label: 'Sage & Limestone', bg: '#f4f0e8', primary: '#527863', light: true },
  navy: { label: 'Biru Putih (Default)', bg: '#f8fafc', primary: '#2563eb', light: true },
  dark: { label: 'Executive Dark', bg: '#080c14', primary: '#10b981' }
};

export const DesktopSettingsLivePreview: React.FC<DesktopSettingsLivePreviewProps> = ({
  settingsForm,
  settingsSlug,
  storeSlug,
  settingsSubTab
}) => {
  const title = (settingsForm?.store_title || '').trim() || 'Nama Katalog Anda';
  const slogan = (settingsForm?.store_slogan || '').trim() || 'Tambahkan slogan singkat untuk memperkenalkan katalog Anda.';
  const slugDisplay = (settingsSlug || storeSlug || 'tautan-katalog').trim();
  const logoUrl = (settingsForm?.store_logo_url || '').trim();
  const coverUrl = (settingsForm?.store_cover_url || '').trim();
  const coverObjectPosition = resolveCoverObjectPosition(settingsForm?.store_cover_position);
  const themeKey = String(settingsForm?.store_theme || 'navy').toLowerCase();
  const themeMeta = THEME_SWATCHES[themeKey] || THEME_SWATCHES.navy;

  const hasIdentity = Boolean((settingsForm?.store_title || '').trim() && (settingsForm?.store_slogan || '').trim());
  const hasContact = Boolean((settingsForm?.whatsapp_number || '').trim() || (settingsForm?.official_website || '').trim());
  const hasAbout = Boolean((settingsForm?.about_description || '').trim() || (settingsForm?.about_location || '').trim());
  const hasTheme = Boolean(settingsForm?.store_theme);

  const checklist = [
    { label: 'Identitas & Slogan Utama', done: hasIdentity, icon: Store },
    { label: 'Saluran WhatsApp / Kontak', done: hasContact, icon: MessageCircle },
    { label: 'Profil & Lokasi Tentang Kami', done: hasAbout, icon: MapPin },
    { label: `Tema Visual (${themeMeta.label})`, done: hasTheme, icon: Palette }
  ];
  const completedCount = checklist.filter((c) => c.done).length;
  const progressPct = Math.round((completedCount / checklist.length) * 100);

  const initials = title
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w: string) => w[0]?.toUpperCase() || '')
    .join('') || 'CT';

  const contextTip =
    settingsSubTab === 'contact'
      ? 'Nomor WhatsApp dan jam operasional tampil langsung pada tombol Hubungi Kami di halaman publik katalog.'
      : settingsSubTab === 'about'
        ? 'Cerita singkat dan kartu komitmen membantu calon pembeli lebih percaya sebelum menghubungi toko.'
        : 'Perubahan nama, tautan, logo, dan slogan akan langsung diperbarui pada etalase publik setelah disimpan.';

  return (
    <aside
      aria-label="Pratinjau kartu katalog publik"
      style={{
        position: 'sticky',
        top: '82px',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem'
      }}
    >
      {/* Live Storefront Card Preview */}
      <div
        className="glass-panel"
        style={{
          borderRadius: '1rem',
          border: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-card)',
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            padding: '0.7rem 1rem',
            borderBottom: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-deep)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem'
          }}
        >
          <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <Sparkles size={13} style={{ color: 'var(--primary)' }} />
            Pratinjau Etalase Publik
          </span>
          <span
            style={{
              fontSize: '0.67rem',
              fontWeight: 700,
              padding: '0.14rem 0.48rem',
              borderRadius: '999px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-light)',
              color: 'var(--primary)'
            }}
          >
            Live
          </span>
        </div>

        {/* Mini Storefront Banner */}
        <div style={{ padding: '1.1rem 1.15rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <div
            style={{
              borderRadius: '0.8rem',
              backgroundColor: themeMeta.bg,
              border: `1px solid ${themeMeta.primary}45`,
              color: themeMeta.light ? '#0f172a' : '#f8fafc',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {coverUrl && (
              <div style={{ width: '100%', height: '82px', overflow: 'hidden', backgroundColor: themeMeta.bg }}>
                <img
                  src={coverUrl}
                  alt={`Sampul ${title}`}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: coverObjectPosition, display: 'block' }}
                />
              </div>
            )}
          <div
            style={{
              padding: '1rem',
              paddingTop: coverUrl ? '0.65rem' : '1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div
                style={{
                  width: '44px',
                  height: '44px',
                  marginTop: coverUrl ? '-26px' : undefined,
                  position: 'relative',
                  zIndex: 2,
                  borderRadius: '0.68rem',
                  backgroundColor: coverUrl ? themeMeta.bg : `${themeMeta.primary}22`,
                  border: coverUrl ? `3px solid ${themeMeta.bg}` : `1px solid ${themeMeta.primary}55`,
                  boxShadow: coverUrl ? '0 4px 12px rgba(15, 23, 42, 0.18)' : undefined,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  flexShrink: 0,
                  fontWeight: 800,
                  fontSize: '0.92rem',
                  color: themeMeta.primary
                }}
              >
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={`Logo ${title}`}
                    style={{ width: '100%', height: '100%', objectFit: 'contain', padding: '4px' }}
                  />
                ) : (
                  initials
                )}
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    fontSize: themeMeta.serif ? '1.1rem' : '0.95rem',
                    fontWeight: themeMeta.serif ? 600 : 800,
                    fontFamily: themeMeta.serif ? "'Cormorant Garamond', Georgia, serif" : 'inherit',
                    lineHeight: 1.2,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {title}
                </div>
                <div
                  style={{
                    fontSize: '0.72rem',
                    fontFamily: 'monospace',
                    color: themeMeta.primary,
                    fontWeight: 700,
                    marginTop: '0.15rem',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}
                >
                  catavor.com/{slugDisplay}
                </div>
              </div>
            </div>

            <p
              style={{
                margin: 0,
                fontSize: '0.76rem',
                lineHeight: 1.45,
                color: themeMeta.light ? '#475569' : '#cbd5e1',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden'
              }}
            >
              {slogan}
            </p>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', paddingTop: '0.2rem' }}>
              <span
                style={{
                  fontSize: '0.66rem',
                  fontWeight: 700,
                  padding: '0.16rem 0.5rem',
                  borderRadius: '999px',
                  backgroundColor: `${themeMeta.primary}20`,
                  color: themeMeta.primary
                }}
              >
                {themeMeta.label}
              </span>
              {(settingsForm?.about_location || '').trim() && (
                <span
                  style={{
                    fontSize: '0.66rem',
                    fontWeight: 600,
                    color: themeMeta.light ? '#475569' : '#94a3b8',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.22rem',
                    maxWidth: '170px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}
                >
                  <MapPin size={10} />
                  {String(settingsForm.about_location).split('\n')[0]}
                </span>
              )}
            </div>
          </div>
          </div>

          {storeSlug && (
            <a
              href={`/${storeSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.45rem',
                padding: '0.52rem 0.9rem',
                borderRadius: '0.6rem',
                border: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-deep)',
                color: 'var(--text-primary)',
                fontSize: '0.78rem',
                fontWeight: 700,
                textDecoration: 'none'
              }}
            >
              <Globe size={14} style={{ color: 'var(--primary)' }} />
              <span>Buka Etalase Publik</span>
              <ExternalLink size={12} style={{ opacity: 0.7 }} />
            </a>
          )}
        </div>
      </div>

      {/* Completeness Checklist Card */}
      <div
        className="glass-panel"
        style={{
          padding: '1.05rem 1.15rem',
          borderRadius: '1rem',
          border: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-card)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <strong style={{ fontSize: '0.82rem', color: 'var(--text-primary)' }}>Kelengkapan Profil</strong>
          <span style={{ fontSize: '0.74rem', fontWeight: 800, color: completedCount === checklist.length ? '#10b981' : 'var(--primary)' }}>
            {completedCount}/{checklist.length} ({progressPct}%)
          </span>
        </div>

        <div style={{ height: '6px', borderRadius: '999px', backgroundColor: 'var(--bg-deep)', overflow: 'hidden' }}>
          <div
            style={{
              height: '100%',
              width: `${progressPct}%`,
              borderRadius: '999px',
              backgroundColor: completedCount === checklist.length ? '#10b981' : 'var(--primary)',
              transition: 'width 0.25s ease'
            }}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.48rem' }}>
          {checklist.map((item) => (
            <div
              key={item.label}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.76rem',
                color: item.done ? 'var(--text-primary)' : 'var(--text-muted)'
              }}
            >
              {item.done ? (
                <CheckCircle2 size={14} style={{ color: '#10b981', flexShrink: 0 }} />
              ) : (
                <Circle size={14} style={{ color: 'var(--text-muted)', opacity: 0.6, flexShrink: 0 }} />
              )}
              <span style={{ fontWeight: item.done ? 600 : 500 }}>{item.label}</span>
            </div>
          ))}
        </div>

        <p
          style={{
            margin: '0.15rem 0 0 0',
            paddingTop: '0.65rem',
            borderTop: '1px solid var(--border-light)',
            fontSize: '0.74rem',
            color: 'var(--text-secondary)',
            lineHeight: 1.5
          }}
        >
          {contextTip}
        </p>
      </div>
    </aside>
  );
};

export default DesktopSettingsLivePreview;
