import React from 'react';
import { CheckCircle2, Circle, ExternalLink, Globe, LayoutTemplate, MapPin, MessageCircle, Palette, Sparkles, Store } from 'lucide-react';
import { computeStoreProfileCompleteness } from '../../../shared/store/storeProfileCompleteness';
import { decodeHtmlEntities } from '../../../shared/text/htmlEntities';
import {
  PALETTE_MAP,
  normalizeStorefrontThemeConfig,
  resolveAccessibleAccent,
  resolveCoverObjectPosition,
  sanitizePaletteId,
} from '../../../shared/theme/storefrontThemeStudio';
import { SharedAboutPagePreviewCanvas } from '../../../shared/theme/SharedAboutPagePreview';
import { getAboutLayoutMeta } from '../../../shared/theme/aboutPagePreviewHelpers';

export interface DesktopSettingsLivePreviewProps {
  settings?: any;
  settingsForm: any;
  settingsSlug: string;
  storeSlug: string | null;
  settingsSubTab: 'general' | 'contact' | 'about' | 'theme' | 'domain';
}

export const DesktopSettingsLivePreview: React.FC<DesktopSettingsLivePreviewProps> = ({
  settings,
  settingsForm,
  settingsSlug,
  storeSlug,
  settingsSubTab,
}) => {
  // Decouple catalog display name from slug draft: keep persisted title if draft field hasn't been hydrated yet.
  const rawTitle = settingsForm?.store_title !== undefined && String(settingsForm.store_title).trim() !== ''
    ? settingsForm.store_title
    : (settingsForm?.store_title === '' ? '' : settings?.store_title);
  const title = (rawTitle || settings?.store_title || '').trim() || 'Nama Katalog Anda';
  const slogan = (settingsForm?.store_slogan || '').trim() || 'Tambahkan slogan singkat untuk memperkenalkan katalog Anda.';
  const slugDisplay = (settingsSlug || storeSlug || 'tautan-katalog').trim();
  const logoUrl = (settingsForm?.store_logo_url || '').trim();
  const coverUrl = (settingsForm?.store_cover_url || '').trim();
  const coverObjectPosition = resolveCoverObjectPosition(settingsForm?.store_cover_position);
  const normalizedTheme = normalizeStorefrontThemeConfig(
    settingsForm?.theme_config,
    settingsForm?.store_theme || 'navy',
  );
  const paletteDef = PALETTE_MAP[sanitizePaletteId(normalizedTheme.palette)] || PALETTE_MAP.navy;
  const resolvedAccent = resolveAccessibleAccent(
    normalizedTheme.accent_color || paletteDef.primary,
    paletteDef.id,
  );
  const aboutLayoutMeta = getAboutLayoutMeta(normalizedTheme.about_layout);
  const isAboutMode = settingsSubTab === 'about';
  const themeMeta = {
    label: paletteDef.name,
    bg: paletteDef.bgDeep,
    primary: resolvedAccent ? resolvedAccent.primary : paletteDef.primary,
    primaryText: resolvedAccent ? resolvedAccent.primaryStrong : paletteDef.primary,
    textPrimary: paletteDef.textPrimary,
    textSecondary: paletteDef.textSecondary,
    light: !paletteDef.isDark,
    serif:
      normalizedTheme.font_pairing === 'editorial' ||
      normalizedTheme.font_pairing === 'artisanal' ||
      normalizedTheme.font_pairing === 'classic',
  };

  const completeness = computeStoreProfileCompleteness({
    savedSettings: settings,
    draftSettings: settingsForm,
    themeLabel: themeMeta.label,
  });
  const checklist = completeness.items;
  const completedCount = completeness.completedCount;
  const progressPct = completeness.progressPct;
  const hasUnsavedDraftChanges = completeness.hasUnsavedDraftChanges;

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
            {isAboutMode ? (
              <LayoutTemplate size={13} style={{ color: 'var(--primary-strong, var(--primary))' }} />
            ) : (
              <Sparkles size={13} style={{ color: 'var(--primary-strong, var(--primary))' }} />
            )}
            {isAboutMode ? 'Pratinjau Tentang Kami' : 'Pratinjau Etalase Publik'}
          </span>
          <span
            style={{
              fontSize: '0.67rem',
              fontWeight: 700,
              padding: '0.14rem 0.48rem',
              borderRadius: '999px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-light)',
              color: 'var(--primary-strong, var(--primary))'
            }}
          >
            {isAboutMode ? aboutLayoutMeta.name : 'Live'}
          </span>
        </div>

        {/* Context-Aware Live Preview Canvas (About Page vs Storefront Header) */}
        <div style={{ padding: '1.1rem 1.15rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          {isAboutMode ? (
            <div
              style={{
                borderRadius: '0.8rem',
                border: '1px solid var(--border-light)',
                overflow: 'hidden',
              }}
            >
              <SharedAboutPagePreviewCanvas
                themeConfig={normalizedTheme}
                fallbackTheme={normalizedTheme.palette}
                storeTitle={title}
                storeSlogan={slogan}
                storeLogoUrl={logoUrl}
                storeCoverUrl={coverUrl}
                storeCoverPosition={settingsForm?.store_cover_position || 'center'}
                aboutTitle={settingsForm?.about_title}
                aboutSlogan={settingsForm?.about_slogan}
                aboutDescription={settingsForm?.about_description}
                aboutCards={settingsForm?.about_cards}
                aboutLocation={settingsForm?.about_location}
                hasWhatsApp={Boolean((settingsForm?.whatsapp_number || '').trim())}
              />
            </div>
          ) : (
          <div
            style={{
              borderRadius: '0.8rem',
              backgroundColor: themeMeta.bg,
              border: `1px solid ${themeMeta.primary}45`,
              color: themeMeta.textPrimary,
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
                  color: themeMeta.primaryText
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
                    color: themeMeta.primaryText,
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
                color: themeMeta.textSecondary,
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
                  color: themeMeta.primaryText
                }}
              >
                {themeMeta.label}
              </span>
              {(settingsForm?.about_location || '').trim() && (
                <span
                  style={{
                    fontSize: '0.66rem',
                    fontWeight: 600,
                    color: themeMeta.textSecondary,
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
                  {decodeHtmlEntities(String(settingsForm.about_location).split('\n')[0])}
                </span>
              )}
            </div>
          </div>
          </div>
          )}

          {storeSlug && (
            <a
              href={isAboutMode ? `/${storeSlug}?tab=about` : `/${storeSlug}`}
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
              <Globe size={14} style={{ color: 'var(--primary-strong, var(--primary))' }} />
              <span>{isAboutMode ? 'Buka Halaman Tentang Kami' : 'Buka Etalase Publik'}</span>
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
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
          <strong style={{ fontSize: '0.82rem', color: 'var(--text-primary)' }}>Kelengkapan Profil</strong>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            {hasUnsavedDraftChanges && (
              <span style={{ fontSize: '0.66rem', fontWeight: 700, padding: '0.1rem 0.42rem', borderRadius: '999px', backgroundColor: 'rgba(245, 158, 11, 0.14)', color: 'var(--status-warning-text, #b45309)' }}>
                Belum disimpan
              </span>
            )}
            <span style={{ fontSize: '0.74rem', fontWeight: 800, color: completedCount === checklist.length ? 'var(--status-open-text, #065f46)' : 'var(--primary-strong, var(--primary))' }}>
              {completedCount}/{checklist.length} ({progressPct}%)
            </span>
          </div>
        </div>
        {hasUnsavedDraftChanges && (
          <p style={{ margin: 0, fontSize: '0.7rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
            Meter dihitung berdasarkan data yang sudah disimpan. Klik Simpan Pengaturan untuk memperbarui skor.
          </p>
        )}

        <div style={{ height: '6px', borderRadius: '999px', backgroundColor: 'var(--bg-deep)', overflow: 'hidden' }}>
          <div
            style={{
              height: '100%',
              width: `${progressPct}%`,
              borderRadius: '999px',
              backgroundColor: completedCount === checklist.length ? 'var(--status-open-text, #065f46)' : 'var(--primary)',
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
                <CheckCircle2 size={14} style={{ color: 'var(--status-open-text, #065f46)', flexShrink: 0 }} />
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
