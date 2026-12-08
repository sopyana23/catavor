import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Eye,
  LayoutTemplate,
  MapPin,
  MessageCircle,
  Sparkles,
} from 'lucide-react';
import {
  FONT_PAIRING_MAP,
  PALETTE_MAP,
  ensureFontPairingLoaded,
  normalizeStorefrontThemeConfig,
  resolveAccessibleAccent,
  resolveCoverObjectPosition,
  type StorefrontThemeConfig,
} from './storefrontThemeStudio';
import {
  buildStorefrontCanvasPreviewStyle,
  getAboutLayoutMeta,
  parseAboutPreviewCards,
  resolveAboutPreviewHeadline,
  resolveAboutPreviewSubtitle,
  stripPlainTextExcerpt,
  type AboutPreviewCardItem,
} from './aboutPagePreviewHelpers';

export {
  buildStorefrontCanvasPreviewStyle,
  getAboutLayoutMeta,
  parseAboutPreviewCards,
  resolveAboutPreviewHeadline,
  resolveAboutPreviewSubtitle,
  stripPlainTextExcerpt,
  type AboutPreviewCardItem,
};

export interface SharedAboutPagePreviewCanvasProps {
  themeConfig?: unknown;
  fallbackTheme?: string;
  storeTitle?: string;
  storeSlogan?: string;
  storeLogoUrl?: string;
  storeCoverUrl?: string;
  storeCoverPosition?: string;
  aboutTitle?: string;
  aboutSlogan?: string;
  aboutDescription?: string;
  aboutCards?: unknown;
  aboutLocation?: string;
  hasWhatsApp?: boolean;
  compact?: boolean;
}

export interface SharedAboutLayoutSummaryCardProps {
  formFactor: 'desktop' | 'tablet' | 'mobile';
  themeConfig?: unknown;
  fallbackTheme?: string;
  storeTitle?: string;
  storeSlogan?: string;
  storeLogoUrl?: string;
  storeCoverUrl?: string;
  storeCoverPosition?: string;
  aboutTitle?: string;
  aboutSlogan?: string;
  aboutDescription?: string;
  aboutCards?: unknown;
  aboutLocation?: string;
  hasWhatsApp?: boolean;
  /** Desktop renders the sticky live preview in the right companion column so inline preview stays false (zero redundancy). */
  showInlinePreview?: boolean;
  onOpenThemeStudioAboutLayout: () => void;
}

export const SharedAboutPagePreviewCanvas: React.FC<SharedAboutPagePreviewCanvasProps> = ({
  themeConfig,
  fallbackTheme = 'navy',
  storeTitle,
  storeSlogan,
  storeLogoUrl,
  storeCoverUrl,
  storeCoverPosition,
  aboutTitle,
  aboutSlogan,
  aboutDescription,
  aboutCards,
  aboutLocation,
  hasWhatsApp = true,
  compact = false,
}) => {
  const cfg: StorefrontThemeConfig = useMemo(
    () => normalizeStorefrontThemeConfig(themeConfig, fallbackTheme),
    [themeConfig, fallbackTheme],
  );

  useEffect(() => {
    ensureFontPairingLoaded(cfg.font_pairing);
  }, [cfg.font_pairing]);

  const palette = PALETTE_MAP[cfg.palette] || PALETTE_MAP.navy;
  const fontDef = FONT_PAIRING_MAP[cfg.font_pairing] || FONT_PAIRING_MAP.modern;
  const isSerifHeading =
    cfg.font_pairing === 'editorial' ||
    cfg.font_pairing === 'artisanal' ||
    cfg.font_pairing === 'classic';

  const resolvedAccent = useMemo(
    () => resolveAccessibleAccent(cfg.accent_color || palette.primary, cfg.palette),
    [cfg.accent_color, cfg.palette],
  );

  const previewPrimary = resolvedAccent ? resolvedAccent.primary : palette.primary;
  const previewTextAccent = resolvedAccent ? resolvedAccent.primaryStrong : palette.primary;
  const previewOnPrimary = resolvedAccent ? resolvedAccent.onPrimary : palette.onPrimary;
  const previewGlow = resolvedAccent
    ? resolvedAccent.primaryGlow
    : palette.isDark
      ? 'rgba(255, 255, 255, 0.10)'
      : 'rgba(15, 23, 42, 0.06)';

  const previewRadius =
    cfg.surface_style === 'sharp'
      ? '4px'
      : cfg.surface_style === 'elevated'
        ? '14px'
        : cfg.surface_style === 'hairline'
          ? '8px'
          : cfg.surface_style === 'crayon'
            ? '16px 12px 18px 11px / 12px 18px 11px 16px'
            : cfg.surface_style === 'sketch'
              ? '165px 10px 145px 10px / 10px 145px 10px 165px'
              : cfg.surface_style === 'risograph'
                ? '6px'
                : cfg.surface_style === 'notebook-tab'
                  ? '10px 10px 5px 5px'
                  : '10px';

  const previewBtnRadius =
    cfg.surface_style === 'elevated'
      ? '999px'
      : cfg.surface_style === 'sharp' || cfg.surface_style === 'risograph'
        ? '4px'
        : cfg.surface_style === 'crayon'
          ? '12px 9px 14px 10px'
          : cfg.surface_style === 'sketch'
            ? '14px 4px 16px 4px'
            : cfg.surface_style === 'notebook-tab'
              ? '8px 8px 3px 3px'
              : '8px';

  const previewCardBorder =
    cfg.surface_style === 'sharp'
      ? `1.5px solid ${palette.isDark ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.26)'}`
      : cfg.surface_style === 'crayon' || cfg.surface_style === 'sketch' || cfg.surface_style === 'risograph'
        ? `2px solid ${palette.textPrimary}`
        : cfg.surface_style === 'notebook-tab'
          ? `1.5px solid ${palette.textPrimary}`
          : cfg.surface_style === 'glass'
            ? `1px solid ${palette.isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.16)'}`
            : `1px solid ${palette.borderLight}`;

  const previewCardBg =
    cfg.surface_style === 'glass'
      ? palette.isDark
        ? 'rgba(255, 255, 255, 0.06)'
        : 'rgba(255, 255, 255, 0.82)'
      : palette.bgCard;

  const previewShadow =
    cfg.surface_style === 'elevated'
      ? palette.isDark
        ? '0 10px 24px rgba(0, 0, 0, 0.35)'
        : '0 8px 20px rgba(15, 23, 42, 0.08)'
      : cfg.surface_style === 'crayon' || cfg.surface_style === 'risograph'
        ? `3px 3px 0px ${previewPrimary}`
        : cfg.surface_style === 'sketch'
          ? `3px 3px 0px ${palette.isDark ? 'rgba(244,241,230,0.45)' : 'rgba(26,25,22,0.68)'}`
          : cfg.surface_style === 'notebook-tab'
            ? `0 3px 0 ${palette.isDark ? 'rgba(255,255,255,0.28)' : 'rgba(26,25,22,0.34)'}`
            : cfg.surface_style === 'glass'
              ? 'inset 0 1px 0 rgba(255, 255, 255, 0.14)'
              : 'none';

  const displayBrand = (storeTitle || '').trim() || 'Nama Katalog Anda';
  const displayInitial = displayBrand.charAt(0).toUpperCase();
  const displayHeadline = resolveAboutPreviewHeadline(aboutTitle, storeTitle);
  const displaySubtitle = resolveAboutPreviewSubtitle(aboutSlogan, aboutDescription, storeSlogan);
  const displayCover = (storeCoverUrl || '').trim();
  const displayLogo = (storeLogoUrl || '').trim();
  const parsedCards = useMemo(() => parseAboutPreviewCards(aboutCards), [aboutCards]);
  const cardLabels =
    parsedCards.length > 0
      ? parsedCards.map((c) => c.title)
      : ['Kualitas Terjaga', 'Transaksi Aman', 'Respon Cepat'];

  const locationShort = stripPlainTextExcerpt(
    String(aboutLocation || '').split('\n')[0],
    26,
  );
  const contactChips = [
    locationShort || 'Lokasi Resmi',
    'Jam Buka',
    hasWhatsApp ? 'WhatsApp Resmi' : 'Kontak Resmi',
  ];

  return (
    <div
      data-about-live-preview={cfg.about_layout}
      data-about-preview-surface={cfg.surface_style}
      data-about-preview-intensity={cfg.canvas_intensity || 'balanced'}
      style={{
        padding: compact ? '0.8rem' : '0.95rem',
        ...buildStorefrontCanvasPreviewStyle(
          cfg.canvas_bg,
          palette,
          previewPrimary,
          cfg.canvas_intensity || 'balanced',
        ),
        color: palette.textPrimary,
        fontFamily: fontDef.bodyFamily,
        display: 'flex',
        flexDirection: 'column',
        gap: '0.65rem',
        transition: 'background-color 0.22s ease, color 0.22s ease',
      }}
    >
      {/* SHOWCASE BANNER (only in showcase mode) */}
      {cfg.about_layout === 'showcase' && (
        <div
          style={{
            background: displayCover
              ? previewCardBg
              : `linear-gradient(135deg, ${previewGlow} 0%, ${previewCardBg} 100%)`,
            border: previewCardBorder,
            borderRadius: previewRadius,
            boxShadow: previewShadow,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {displayCover && (
            <div style={{ width: '100%', height: '64px', overflow: 'hidden', backgroundColor: palette.bgDeep }}>
              <img
                src={displayCover}
                alt={`Sampul ${displayBrand}`}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  objectPosition: resolveCoverObjectPosition(storeCoverPosition),
                  display: 'block',
                }}
              />
            </div>
          )}
          <div
            style={{
              padding: displayCover ? '0.6rem 0.85rem 0.8rem' : '0.85rem',
              display: 'flex',
              alignItems: displayCover ? 'flex-start' : 'center',
              justifyContent: 'space-between',
              gap: '0.6rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: displayCover ? 'flex-start' : 'center', gap: '0.55rem', minWidth: 0, flex: 1 }}>
              {(displayCover || displayLogo) && (
                <div
                  style={{
                    width: '34px',
                    height: '34px',
                    marginTop: displayCover ? '-22px' : undefined,
                    position: 'relative',
                    zIndex: 2,
                    borderRadius: cfg.surface_style === 'elevated' ? '999px' : cfg.surface_style === 'sharp' ? '4px' : '8px',
                    backgroundColor: palette.bgCard,
                    border: `2px solid ${palette.bgCard}`,
                    boxShadow: '0 4px 10px rgba(0,0,0,0.14)',
                    color: previewTextAccent,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 700,
                    fontSize: '0.78rem',
                    overflow: 'hidden',
                    flexShrink: 0,
                  }}
                >
                  {displayLogo ? (
                    <img src={displayLogo} alt={displayBrand} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    displayInitial
                  )}
                </div>
              )}
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontFamily: fontDef.headingFamily,
                    fontSize: isSerifHeading ? '1.05rem' : '0.9rem',
                    fontWeight: 700,
                    color: palette.textPrimary,
                    lineHeight: 1.2,
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {displayHeadline}
                </div>
                <div
                  style={{
                    fontSize: '0.64rem',
                    color: palette.textSecondary,
                    marginTop: '0.18rem',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {displaySubtitle}
                </div>
              </div>
            </div>
            <span
              style={{
                alignSelf: 'center',
                fontSize: '0.62rem',
                fontWeight: 700,
                padding: '0.32rem 0.65rem',
                borderRadius: previewBtnRadius,
                backgroundColor: previewPrimary,
                color: previewOnPrimary,
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              Hubungi
            </span>
          </div>
        </div>
      )}

      {/* EDITORIAL CENTERED STORY */}
      {cfg.about_layout === 'editorial' ? (
        <div
          style={{
            backgroundColor: previewCardBg,
            border: previewCardBorder,
            borderRadius: previewRadius,
            boxShadow: previewShadow,
            padding: '0.95rem 0.85rem',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: '0.45rem',
          }}
        >
          <span
            style={{
              width: '34px',
              height: '34px',
              borderRadius: cfg.surface_style === 'elevated' ? '999px' : cfg.surface_style === 'sharp' ? '4px' : '8px',
              backgroundColor: previewGlow,
              border: `1px solid ${palette.borderLight}`,
              color: previewTextAccent,
              fontWeight: 800,
              fontSize: '0.85rem',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}
          >
            {displayLogo ? (
              <img src={displayLogo} alt={displayBrand} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              displayInitial
            )}
          </span>
          <div
            style={{
              fontFamily: fontDef.headingFamily,
              fontSize: isSerifHeading ? '1.12rem' : '0.94rem',
              fontWeight: 700,
              color: palette.textPrimary,
              lineHeight: 1.15,
            }}
          >
            {displayHeadline}
          </div>
          <div
            style={{
              fontSize: '0.65rem',
              color: palette.textSecondary,
              maxWidth: '260px',
              lineHeight: 1.45,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {displaySubtitle}
          </div>
          <div style={{ width: '48px', height: '1px', backgroundColor: previewPrimary, opacity: 0.6, margin: '0.12rem 0' }} />
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(3, cardLabels.length)}, minmax(0, 1fr))`, gap: '0.35rem', width: '100%' }}>
            {cardLabels.slice(0, 3).map((item, idx) => (
              <div
                key={`${item}-${idx}`}
                style={{
                  padding: '0.4rem 0.3rem',
                  borderRadius: previewRadius,
                  border: `1px solid ${palette.borderLight}`,
                  backgroundColor: palette.bgDeep,
                  fontSize: '0.6rem',
                  fontWeight: 700,
                  color: palette.textPrimary,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {item}
              </div>
            ))}
          </div>
          <div
            style={{
              width: '100%',
              padding: '0.42rem 0.65rem',
              borderRadius: previewRadius,
              backgroundColor: previewGlow,
              fontSize: '0.62rem',
              fontWeight: 700,
              color: previewTextAccent,
              boxSizing: 'border-box',
            }}
          >
            {contactChips.join(' · ')}
          </div>
        </div>
      ) : (
        /* BENTO, SHOWCASE LOWER GRID, OR COMPACT 2-COLUMN */
        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              cfg.about_layout === 'compact' ? '0.95fr 1.15fr' : '1.25fr 0.9fr',
            gap: '0.55rem',
          }}
        >
          {cfg.about_layout === 'compact' && (
            <div
              style={{
                backgroundColor: previewCardBg,
                border: previewCardBorder,
                borderRadius: previewRadius,
                boxShadow: previewShadow,
                padding: '0.65rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.35rem',
              }}
            >
              <div style={{ fontSize: '0.62rem', fontWeight: 800, color: previewTextAccent, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Kontak Cepat
              </div>
              {contactChips.map((row) => (
                <div
                  key={row}
                  style={{
                    padding: '0.28rem 0.42rem',
                    borderRadius: cfg.surface_style === 'sharp' ? '4px' : '6px',
                    backgroundColor: palette.bgDeep,
                    border: `1px solid ${palette.borderLight}`,
                    fontSize: '0.6rem',
                    fontWeight: 600,
                    color: palette.textPrimary,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {row}
                </div>
              ))}
            </div>
          )}

          <div
            style={{
              backgroundColor: previewCardBg,
              border: previewCardBorder,
              borderRadius: previewRadius,
              boxShadow: previewShadow,
              padding: '0.7rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.38rem',
              minWidth: 0,
            }}
          >
            {cfg.about_layout !== 'showcase' && (
              <div
                style={{
                  fontFamily: fontDef.headingFamily,
                  fontSize: isSerifHeading ? '0.98rem' : '0.84rem',
                  fontWeight: 700,
                  color: palette.textPrimary,
                  lineHeight: 1.2,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
              >
                {displayHeadline}
              </div>
            )}
            <div
              style={{
                fontSize: '0.63rem',
                color: palette.textSecondary,
                lineHeight: 1.45,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {displaySubtitle}
            </div>
            <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', marginTop: '0.12rem' }}>
              {cardLabels.slice(0, 2).map((tag, idx) => (
                <span
                  key={`${tag}-${idx}`}
                  style={{
                    fontSize: '0.58rem',
                    fontWeight: 700,
                    padding: '0.16rem 0.44rem',
                    borderRadius: cfg.surface_style === 'sharp' ? '3px' : '6px',
                    backgroundColor: previewGlow,
                    color: previewTextAccent,
                    maxWidth: '100%',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          {cfg.about_layout !== 'compact' && (
            <div
              style={{
                backgroundColor: previewCardBg,
                border: previewCardBorder,
                borderRadius: previewRadius,
                boxShadow: previewShadow,
                padding: '0.65rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.35rem',
                minWidth: 0,
              }}
            >
              <div style={{ fontSize: '0.62rem', fontWeight: 800, color: palette.textPrimary }}>
                Saluran Resmi
              </div>
              {contactChips.map((row) => (
                <div
                  key={row}
                  style={{
                    padding: '0.26rem 0.4rem',
                    borderRadius: cfg.surface_style === 'sharp' ? '4px' : '6px',
                    backgroundColor: palette.bgDeep,
                    border: `1px solid ${palette.borderLight}`,
                    fontSize: '0.59rem',
                    fontWeight: 600,
                    color: palette.textSecondary,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {row}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Subtle footer metadata strip */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '0.6rem', color: palette.textSecondary, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
          <MapPin size={10} />
          <span>{locationShort || 'Lokasi & kontak mengikuti profil'}</span>
        </span>
        <span style={{ fontSize: '0.6rem', color: previewTextAccent, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
          <MessageCircle size={10} />
          <span>{parsedCards.length > 0 ? `${parsedCards.length} Kartu Komitmen` : 'Siap Ditambahkan'}</span>
        </span>
      </div>
    </div>
  );
};

export const SharedAboutLayoutSummaryCard: React.FC<SharedAboutLayoutSummaryCardProps> = ({
  formFactor,
  themeConfig,
  fallbackTheme = 'navy',
  storeTitle,
  storeSlogan,
  storeLogoUrl,
  storeCoverUrl,
  storeCoverPosition,
  aboutTitle,
  aboutSlogan,
  aboutDescription,
  aboutCards,
  aboutLocation,
  hasWhatsApp = true,
  showInlinePreview = formFactor !== 'desktop',
  onOpenThemeStudioAboutLayout,
}) => {
  const isMobile = formFactor === 'mobile';
  const [previewExpanded, setPreviewExpanded] = useState(true);

  const normalized = useMemo(
    () => normalizeStorefrontThemeConfig(themeConfig, fallbackTheme),
    [themeConfig, fallbackTheme],
  );
  const layoutMeta = getAboutLayoutMeta(normalized.about_layout);
  const paletteMeta = PALETTE_MAP[normalized.palette] || PALETTE_MAP.navy;

  return (
    <div
      data-about-layout-summary="true"
      data-active-about-layout={normalized.about_layout}
      style={{
        borderRadius: '12px',
        backgroundColor: 'var(--bg-deep)',
        border: '1px solid var(--border-light)',
        overflow: 'hidden',
      }}
    >
      {/* Top Status Bar: Active Layout + Single-Source Deep Link to Studio Tema */}
      <div
        style={{
          padding: isMobile ? '0.8rem 0.9rem' : '0.85rem 1rem',
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          alignItems: isMobile ? 'stretch' : 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem', minWidth: 0, flex: 1 }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '9px',
              backgroundColor: 'var(--primary-glow)',
              border: '1px solid var(--border-light)',
              color: 'var(--primary-strong, var(--primary))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <LayoutTemplate size={17} />
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                Tata Letak Aktif: {layoutMeta.name}
              </span>
              <span
                style={{
                  fontSize: '0.64rem',
                  fontWeight: 700,
                  padding: '0.12rem 0.45rem',
                  borderRadius: '999px',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-light)',
                  color: 'var(--primary-strong, var(--primary))',
                }}
              >
                {paletteMeta.name}
              </span>
            </div>
            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              {layoutMeta.desc} Pengaturan tata letak terpusat di Studio Tema agar pratinjau warna, tipografi, dan gaya selalu selaras.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0, flexWrap: 'wrap' }}>
          {showInlinePreview && (
            <button
              type="button"
              data-about-preview-toggle="true"
              onClick={() => setPreviewExpanded((prev) => !prev)}
              style={{
                minHeight: formFactor === 'desktop' ? '36px' : '44px',
                padding: '0.4rem 0.75rem',
                borderRadius: '8px',
                border: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-card)',
                color: 'var(--text-primary)',
                fontSize: '0.74rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.35rem',
                cursor: 'pointer',
                flex: isMobile ? '1 1 auto' : undefined,
              }}
            >
              <Eye size={14} />
              <span>{previewExpanded ? 'Sembunyikan' : 'Pratinjau'}</span>
              {previewExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          )}

          <button
            type="button"
            data-open-about-layout-studio="true"
            onClick={onOpenThemeStudioAboutLayout}
            style={{
              minHeight: formFactor === 'desktop' ? '36px' : '44px',
              padding: '0.42rem 0.85rem',
              borderRadius: '8px',
              border: '1px solid var(--primary)',
              backgroundColor: 'var(--primary-glow)',
              color: 'var(--primary-strong, var(--primary))',
              fontSize: '0.75rem',
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.38rem',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              flex: isMobile ? '1 1 auto' : undefined,
            }}
          >
            <Sparkles size={13} />
            <span>Ubah Tata Letak</span>
            <ArrowRight size={13} />
          </button>
        </div>
      </div>

      {/* Inline Live Preview (Tablet & Mobile only — Desktop already displays it in the sticky right column) */}
      {showInlinePreview && previewExpanded && (
        <div style={{ borderTop: '1px solid var(--border-light)' }}>
          <div
            style={{
              padding: '0.45rem 0.9rem',
              backgroundColor: 'var(--bg-card)',
              borderBottom: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
            }}
          >
            <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Pratinjau Langsung Halaman Tentang Kami
            </span>
            <span style={{ fontSize: '0.66rem', fontWeight: 700, color: 'var(--primary-strong, var(--primary))', whiteSpace: 'nowrap', flexShrink: 0 }}>
              {layoutMeta.tag}
            </span>
          </div>
          <SharedAboutPagePreviewCanvas
            themeConfig={themeConfig}
            fallbackTheme={fallbackTheme}
            storeTitle={storeTitle}
            storeSlogan={storeSlogan}
            storeLogoUrl={storeLogoUrl}
            storeCoverUrl={storeCoverUrl}
            storeCoverPosition={storeCoverPosition}
            aboutTitle={aboutTitle}
            aboutSlogan={aboutSlogan}
            aboutDescription={aboutDescription}
            aboutCards={aboutCards}
            aboutLocation={aboutLocation}
            hasWhatsApp={hasWhatsApp}
            compact={isMobile}
          />
        </div>
      )}
    </div>
  );
};
