import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  CheckCircle2,
  Columns2,
  Dices,
  LayoutGrid,
  Layers,
  Palette,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Square,
  Type,
  Undo2,
} from 'lucide-react';
import {
  ABOUT_LAYOUTS,
  ACCENT_ORNAMENT_PRESETS,
  CANVAS_BG_PRESETS,
  CANVAS_INTENSITY_PRESETS,
  CARD_DENSITIES,
  CARD_RATIOS,
  FONT_PAIRINGS,
  FONT_PAIRING_MAP,
  HERO_LAYOUTS,
  PALETTE_MAP,
  PUBLIC_PALETTES,
  SURFACE_STYLES,
  TEMPLATE_CATEGORIES,
  THEME_STUDIO_TEMPLATES,
  defaultStorefrontThemeConfig,
  ensureFontPairingLoaded,
  generateRandomThemeInspiration,
  getCuratedAccentSwatches,
  normalizeStorefrontThemeConfig,
  resolveAccessibleAccent,
  resolveCoverObjectPosition,
  resolveEffectiveTopOrnament,
  type AboutLayoutId,
  type AccentOrnamentId,
  type CanvasBgId,
  type CanvasIntensityId,
  type CardDensityId,
  type CardRatioId,
  type FontPairingId,
  type HeroLayoutId,
  type PaletteDefinition,
  type PublicPaletteId,
  type RandomThemeInspirationResult,
  type StorefrontThemeConfig,
  type SurfaceStyleId,
  type TemplateCategoryId,
} from './storefrontThemeStudio';
import { SharedAboutLayoutPicker } from './SharedAboutLayoutPicker';
import {
  SharedAboutPagePreviewCanvas,
  buildStorefrontCanvasPreviewStyle as buildCanvasPreviewStyle,
} from './SharedAboutPagePreview';

export type ThemeStudioFormFactor = 'desktop' | 'tablet' | 'mobile';
export type StudioAxisTab = 'templates' | 'color' | 'typography' | 'surface' | 'layout';

export interface ThemeStudioFocusRequest {
  tab: StudioAxisTab;
  previewPage?: 'catalog' | 'about';
  section?: 'about_layout';
  nonce: number;
}

export interface SharedThemeStudioPanelProps {
  formFactor: ThemeStudioFormFactor;
  storeTitle?: string;
  storeSlogan?: string;
  storeLogoUrl?: string;
  storeCoverUrl?: string;
  storeCoverPosition?: string;
  storeSlug?: string;
  aboutTitle?: string;
  aboutSlogan?: string;
  aboutDescription?: string;
  aboutCards?: unknown;
  aboutLocation?: string;
  hasWhatsApp?: boolean;
  focusRequest?: ThemeStudioFocusRequest | null;
  onConsumeFocusRequest?: () => void;
  currentTheme?: string;
  currentThemeConfig?: unknown;
  saving?: boolean;
  onSaveThemeConfig: (
    nextConfig: StorefrontThemeConfig,
    summaryLabel: string,
  ) => Promise<void> | void;
}

const STUDIO_TABS: ReadonlyArray<{
  id: StudioAxisTab;
  label: string;
  shortLabel: string;
  Icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
}> = [
  { id: 'templates', label: 'Template', shortLabel: 'Template', Icon: Sparkles },
  { id: 'color', label: 'Warna & Aksen', shortLabel: 'Warna', Icon: Palette },
  { id: 'typography', label: 'Tulisan', shortLabel: 'Tulisan', Icon: Type },
  { id: 'surface', label: 'Kartu & Kanvas', shortLabel: 'Gaya', Icon: Layers },
  { id: 'layout', label: 'Tata Letak', shortLabel: 'Layout', Icon: LayoutGrid },
];

export const SharedThemeStudioPanel: React.FC<SharedThemeStudioPanelProps> = ({
  formFactor,
  storeTitle,
  storeSlogan,
  storeLogoUrl,
  storeCoverUrl,
  storeCoverPosition,
  storeSlug,
  aboutTitle,
  aboutSlogan,
  aboutDescription,
  aboutCards,
  aboutLocation,
  hasWhatsApp = true,
  focusRequest = null,
  onConsumeFocusRequest,
  currentTheme,
  currentThemeConfig,
  saving = false,
  onSaveThemeConfig,
}) => {
  const persistedConfig = useMemo(
    () => normalizeStorefrontThemeConfig(currentThemeConfig, currentTheme || 'navy'),
    [currentThemeConfig, currentTheme],
  );

  const [draft, setDraft] = useState<StorefrontThemeConfig>(persistedConfig);
  const [activeTab, setActiveTab] = useState<StudioAxisTab>('templates');
  const [templateCategory, setTemplateCategory] = useState<TemplateCategoryId>('all');
  const [previewPage, setPreviewPage] = useState<'catalog' | 'about'>('catalog');
  const [localSaving, setLocalSaving] = useState(false);
  const [lastInspiration, setLastInspiration] = useState<RandomThemeInspirationResult | null>(null);
  const [inspirationHistory, setInspirationHistory] = useState<StorefrontThemeConfig[]>([]);
  const previewCardRef = useRef<HTMLDivElement | null>(null);
  const aboutLayoutSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!focusRequest) return;
    setActiveTab(focusRequest.tab);
    if (focusRequest.previewPage) {
      setPreviewPage(focusRequest.previewPage);
    }
    if (focusRequest.section === 'about_layout') {
      const timer = window.setTimeout(() => {
        aboutLayoutSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        onConsumeFocusRequest?.();
      }, 110);
      return () => window.clearTimeout(timer);
    }
    onConsumeFocusRequest?.();
  }, [focusRequest?.nonce]);

  const visibleTemplates = useMemo(
    () =>
      templateCategory === 'all'
        ? THEME_STUDIO_TEMPLATES
        : THEME_STUDIO_TEMPLATES.filter((t) => t.category === templateCategory),
    [templateCategory],
  );

  // Sync draft when persisted store settings change (e.g. switching store or initial hydration)
  const persistedKey = JSON.stringify(persistedConfig);
  useEffect(() => {
    setDraft(persistedConfig);
  }, [persistedKey]);

  // Preload active font pairing for live preview inside studio (isolated to preview container!)
  useEffect(() => {
    ensureFontPairingLoaded(draft.font_pairing);
  }, [draft.font_pairing]);

  // Preload all pairings when merchant browses Templates or Typography so specimen headings render authentically
  useEffect(() => {
    if (activeTab === 'templates' || activeTab === 'typography') {
      for (const fp of FONT_PAIRINGS) {
        ensureFontPairingLoaded(fp.id);
      }
    }
  }, [activeTab]);

  const isDirty = JSON.stringify(draft) !== persistedKey;
  const isBusy = saving || localSaving;
  const isMobile = formFactor === 'mobile';
  const isDesktop = formFactor === 'desktop';

  const palette = PALETTE_MAP[draft.palette] || PALETTE_MAP.navy;
  const fontDef = FONT_PAIRING_MAP[draft.font_pairing] || FONT_PAIRING_MAP.modern;
  const modeAccentSwatches = useMemo(
    () => getCuratedAccentSwatches(palette.isDark),
    [palette.isDark],
  );
  const resolvedAccent = useMemo(
    () => (draft.accent_color ? resolveAccessibleAccent(draft.accent_color, draft.palette) : null),
    [draft.accent_color, draft.palette],
  );

  const previewPrimary = resolvedAccent ? resolvedAccent.primary : palette.primary;
  const previewOnPrimary = resolvedAccent ? resolvedAccent.onPrimary : palette.onPrimary;
  const previewCanvasIntensity: CanvasIntensityId = draft.canvas_intensity || 'balanced';
  const effectiveTopOrnament = resolveEffectiveTopOrnament(draft.surface_style, draft.accent_ornament);
  const previewGlow = resolvedAccent
    ? resolvedAccent.primaryGlow
    : palette.isDark
      ? 'rgba(255,255,255,0.10)'
      : 'rgba(15,23,42,0.06)';

  const previewRadius =
    draft.surface_style === 'sharp'
      ? '4px'
      : draft.surface_style === 'elevated'
        ? '16px'
        : draft.surface_style === 'hairline'
          ? '10px'
          : draft.surface_style === 'crayon'
            ? '18px 13px 20px 12px / 13px 20px 12px 18px'
            : draft.surface_style === 'sketch'
              ? '185px 10px 165px 11px / 10px 165px 11px 185px'
              : draft.surface_style === 'risograph'
                ? '6px'
                : draft.surface_style === 'notebook-tab'
                  ? '10px 10px 6px 6px'
                  : '12px';

  const previewBtnRadius =
    draft.surface_style === 'sharp' || draft.surface_style === 'risograph'
      ? '4px'
      : draft.surface_style === 'elevated'
        ? '999px'
        : draft.surface_style === 'crayon'
          ? '14px 10px 15px 11px'
          : draft.surface_style === 'sketch'
            ? '16px 4px 18px 5px / 5px 18px 4px 16px'
            : draft.surface_style === 'notebook-tab'
              ? '8px 8px 4px 4px'
              : '8px';

  const previewCardBorder =
    draft.surface_style === 'sharp'
      ? `1.5px solid ${palette.isDark ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.26)'}`
      : draft.surface_style === 'crayon' || draft.surface_style === 'sketch' || draft.surface_style === 'risograph'
        ? `2px solid ${palette.textPrimary}`
        : draft.surface_style === 'notebook-tab'
          ? `1.5px solid ${palette.textPrimary}`
          : `1px solid ${palette.borderLight}`;

  const previewShadow =
    draft.surface_style === 'elevated'
      ? palette.isDark
        ? '0 14px 30px rgba(0,0,0,0.45)'
        : '0 12px 28px -8px rgba(15,23,42,0.14)'
      : draft.surface_style === 'crayon' || draft.surface_style === 'risograph'
        ? `4px 4px 0px ${previewPrimary}`
        : draft.surface_style === 'sketch'
          ? `3px 3px 0px ${palette.isDark ? 'rgba(244,241,230,0.45)' : 'rgba(26,25,22,0.72)'}`
          : draft.surface_style === 'notebook-tab'
            ? `0 3px 0 -1px ${palette.bgCard}, 0 4px 0 0 ${palette.isDark ? 'rgba(255,255,255,0.42)' : 'rgba(26,25,22,0.48)'}`
            : draft.surface_style === 'hairline' || draft.surface_style === 'sharp'
              ? 'none'
              : '0 4px 12px rgba(0,0,0,0.06)';

  const previewCardBg =
    draft.surface_style === 'glass'
      ? palette.isDark
        ? 'rgba(255,255,255,0.07)'
        : 'rgba(255,255,255,0.78)'
      : palette.bgCard;

  const previewAspect =
    draft.card_ratio === 'portrait'
      ? '4 / 5'
      : draft.card_ratio === 'landscape'
        ? '4 / 3'
        : '1 / 1';

  const isSerifHeading =
    draft.font_pairing === 'editorial' ||
    draft.font_pairing === 'artisanal' ||
    draft.font_pairing === 'classic';

  const displayTitle = (storeTitle || '').trim() || 'Nama Etalase Anda';
  const displaySlogan =
    (storeSlogan || '').trim() ||
    'Kurasi produk pilihan dengan tampilan estetik dan pemesanan cepat via WhatsApp.';
  const displayInitial = displayTitle.charAt(0).toUpperCase() || 'C';

  const updateAxis = <K extends keyof StorefrontThemeConfig>(
    key: K,
    value: StorefrontThemeConfig[K],
    preserveTemplate: boolean = false,
  ) => {
    setLastInspiration(null);
    setDraft((prev) => ({
      ...prev,
      [key]: value,
      template_id: preserveTemplate ? prev.template_id : '',
    }));
  };

  const handleApplyTemplate = (tplId: string, config: StorefrontThemeConfig) => {
    setLastInspiration(null);
    setDraft(normalizeStorefrontThemeConfig({ ...config, template_id: tplId }, config.palette));
  };

  const handleRandomInspiration = () => {
    setInspirationHistory((prev) => [...prev.slice(-9), draft]);
    const result = generateRandomThemeInspiration(draft);
    setLastInspiration(result);
    setDraft(result.config);
  };

  const handleUndoInspiration = () => {
    setInspirationHistory((prev) => {
      if (prev.length === 0) return prev;
      const previousDraft = prev[prev.length - 1];
      setDraft(previousDraft);
      if (prev.length === 1) {
        setLastInspiration(null);
      }
      return prev.slice(0, -1);
    });
  };

  const handleResetDefault = () => {
    setLastInspiration(null);
    setInspirationHistory([]);
    setDraft(defaultStorefrontThemeConfig('navy'));
  };

  const renderHonestColorChips = (pal: PaletteDefinition, effectivePrimary: string) => {
    const subtleEdge = pal.isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)';
    return (
      <div
        aria-hidden="true"
        title={`Kombinasi asli: Kanvas ${pal.bgDeep} · Kartu ${pal.bgCard} · Aksen ${effectivePrimary}`}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '3px',
          padding: '4px 5px',
          borderRadius: '8px',
          backgroundColor: pal.bgDeep,
          border: `1px solid ${pal.borderLight}`,
          flexShrink: 0,
        }}
      >
        <span
          style={{
            width: '11px',
            height: '11px',
            borderRadius: '3px',
            backgroundColor: pal.bgDeep,
            border: `1px solid ${subtleEdge}`,
          }}
        />
        <span
          style={{
            width: '11px',
            height: '11px',
            borderRadius: '3px',
            backgroundColor: pal.bgCard,
            border: `1px solid ${subtleEdge}`,
          }}
        />
        <span
          style={{
            width: '13px',
            height: '13px',
            borderRadius: '999px',
            backgroundColor: effectivePrimary,
            border: `1px solid ${subtleEdge}`,
          }}
        />
      </div>
    );
  };

  const handleCommitSave = async () => {
    if (isBusy) return;
    setLocalSaving(true);
    try {
      const matchedTpl = THEME_STUDIO_TEMPLATES.find((t) => t.id === draft.template_id);
      const summaryLabel = matchedTpl
        ? matchedTpl.name
        : `${palette.name} + ${fontDef.name}`;
      await onSaveThemeConfig(draft, summaryLabel);
    } finally {
      setLocalSaving(false);
    }
  };

  const renderLivePreview = () => (
    <div
      ref={previewCardRef}
      aria-label="Pratinjau langsung etalase publik"
      style={{
        borderRadius: '14px',
        border: '1px solid var(--border-light)',
        backgroundColor: 'var(--bg-card)',
        overflow: 'hidden',
        boxShadow: 'var(--shadow-md)',
        ...(isDesktop ? { position: 'sticky' as const, top: '82px' } : {}),
      }}
    >
      {/* Preview Chrome Bar */}
      <div
        style={{
          padding: '0.6rem 0.85rem',
          borderBottom: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-deep)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
          <Sparkles size={13} style={{ color: 'var(--primary)', flexShrink: 0 }} />
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              color: 'var(--text-primary)',
              letterSpacing: '0.02em',
              whiteSpace: 'nowrap',
            }}
          >
            Pratinjau Langsung
          </span>
        </div>
        <div
          role="group"
          aria-label="Pilih halaman pratinjau"
          style={{
            display: 'inline-flex',
            padding: '2px',
            borderRadius: '999px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-light)',
            gap: '2px',
          }}
        >
          {(
            [
              { id: 'catalog', label: 'Etalase' },
              { id: 'about', label: 'Tentang Kami' },
            ] as const
          ).map((mode) => {
            const activeMode = previewPage === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                aria-pressed={activeMode}
                data-preview-page-toggle={mode.id}
                onClick={() => setPreviewPage(mode.id)}
                style={{
                  minHeight: '26px',
                  padding: '0.18rem 0.6rem',
                  borderRadius: '999px',
                  border: 'none',
                  backgroundColor: activeMode ? 'var(--primary)' : 'transparent',
                  color: activeMode ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                  fontSize: '0.66rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  whiteSpace: 'nowrap',
                }}
              >
                {mode.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Simulated Public Storefront Canvas (Strictly isolated inline tokens) */}
      <div
        data-studio-preview="true"
        data-preview-mode={previewPage}
        data-preview-canvas={draft.canvas_bg}
        data-preview-intensity={previewCanvasIntensity}
        data-preview-ornament={effectiveTopOrnament}
        style={{
          padding: previewPage === 'about' ? 0 : (isMobile ? '0.85rem' : '1rem'),
          ...(previewPage === 'about'
            ? {}
            : buildCanvasPreviewStyle(draft.canvas_bg, palette, previewPrimary, previewCanvasIntensity)),
          color: palette.textPrimary,
          fontFamily: fontDef.bodyFamily,
          display: 'flex',
          flexDirection: 'column',
          gap: '0.8rem',
          transition: 'background-color 0.25s ease, color 0.25s ease',
        }}
      >
        {previewPage === 'about' ? (
          <SharedAboutPagePreviewCanvas
            themeConfig={draft}
            fallbackTheme={draft.palette}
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
        ) : (
          <>
        {/* Mini Hero Block (supports Overlap Cover when storeCoverUrl is set) */}
        <div
          style={{
            backgroundColor: previewCardBg,
            border: previewCardBorder,
            borderRadius: previewRadius,
            boxShadow: previewShadow,
            backdropFilter: draft.surface_style === 'glass' ? 'blur(12px)' : undefined,
            overflow: 'hidden',
          }}
        >
          {effectiveTopOrnament === 'crayon-ribbon' && (
            <div
              aria-hidden="true"
              style={{
                height: '5px',
                width: '100%',
                background: 'linear-gradient(90deg, #e0314b 0% 25%, #eab308 25% 50%, #2563eb 50% 75%, #1f8a5b 75% 100%)',
              }}
            />
          )}
          {effectiveTopOrnament === 'sketch-wave' && (
            <div
              aria-hidden="true"
              style={{
                height: '6px',
                margin: '3px 10px 0',
                backgroundColor: previewPrimary,
                opacity: 0.78,
                WebkitMaskImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='6' viewBox='0 0 48 6'%3E%3Cpath d='M0 3 Q 6 0.5, 12 3 T 24 3 T 36 3 T 48 3' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round'/%3E%3C/svg%3E")`,
                maskImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='6' viewBox='0 0 48 6'%3E%3Cpath d='M0 3 Q 6 0.5, 12 3 T 24 3 T 36 3 T 48 3' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round'/%3E%3C/svg%3E")`,
                WebkitMaskRepeat: 'repeat-x',
                maskRepeat: 'repeat-x',
              }}
            />
          )}
          {effectiveTopOrnament === 'riso-stripe' && (
            <div
              aria-hidden="true"
              style={{
                height: '6px',
                width: '100%',
                background: `repeating-linear-gradient(-45deg, ${previewPrimary} 0px, ${previewPrimary} 5px, transparent 5px, transparent 9px)`,
                borderBottom: `1.5px solid ${palette.textPrimary}`,
              }}
            />
          )}
          {effectiveTopOrnament === 'notebook-tabs' && (
            <div
              aria-hidden="true"
              style={{
                height: '5px',
                width: '100%',
                background: `linear-gradient(90deg, ${previewPrimary} 0 48px, transparent 48px 52px, ${palette.textPrimary} 52px 96px, transparent 96px 100%)`,
                borderBottom: `1px dashed ${palette.borderLight}`,
              }}
            />
          )}
          {(storeCoverUrl || '').trim() && (
            <div
              style={{
                width: '100%',
                height: draft.hero_layout === 'compact' ? '56px' : '74px',
                overflow: 'hidden',
                backgroundColor: palette.bgDeep,
              }}
            >
              <img
                src={(storeCoverUrl || '').trim()}
                alt={`Sampul ${displayTitle}`}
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
            padding:
              draft.hero_layout === 'compact'
                ? '0.65rem 0.8rem'
                : draft.hero_layout === 'centered'
                  ? '1.05rem 0.9rem'
                  : '0.85rem 1rem',
            paddingTop: (storeCoverUrl || '').trim() ? '0.6rem' : undefined,
            display: 'flex',
            flexDirection: draft.hero_layout === 'centered' ? 'column' : 'row',
            alignItems: 'center',
            justifyContent: draft.hero_layout === 'centered' ? 'center' : 'space-between',
            textAlign: draft.hero_layout === 'centered' ? 'center' : 'left',
            gap: draft.hero_layout === 'centered' ? '0.5rem' : '0.7rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: draft.hero_layout === 'centered' ? 'column' : 'row',
              alignItems: 'center',
              gap: '0.6rem',
              minWidth: 0,
              flex: draft.hero_layout === 'centered' ? undefined : 1,
            }}
          >
            <div
              style={{
                width: draft.hero_layout === 'compact' ? '34px' : '42px',
                height: draft.hero_layout === 'compact' ? '34px' : '42px',
                marginTop: (storeCoverUrl || '').trim()
                  ? draft.hero_layout === 'centered'
                    ? '-28px'
                    : '-22px'
                  : undefined,
                position: 'relative',
                zIndex: 2,
                borderRadius:
                  draft.surface_style === 'elevated'
                    ? '999px'
                    : draft.surface_style === 'sharp' || draft.surface_style === 'risograph'
                      ? '4px'
                      : draft.surface_style === 'sketch'
                        ? '56% 44% 52% 48% / 48% 54% 46% 52%'
                        : draft.surface_style === 'crayon'
                          ? '14px 10px 15px 11px'
                          : draft.surface_style === 'notebook-tab'
                            ? '9px 9px 3px 3px'
                            : '10px',
                backgroundColor: (storeCoverUrl || '').trim() ? palette.bgCard : previewGlow,
                border: (storeCoverUrl || '').trim()
                  ? `3px solid ${palette.bgCard}`
                  : `1px solid ${previewPrimary}`,
                boxShadow: (storeCoverUrl || '').trim() ? '0 4px 10px rgba(0,0,0,0.16)' : undefined,
                color: previewPrimary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '0.95rem',
                fontFamily: fontDef.headingFamily,
                overflow: 'hidden',
                flexShrink: 0,
              }}
            >
              {storeLogoUrl ? (
                <img
                  src={storeLogoUrl}
                  alt={displayTitle}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                displayInitial
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontFamily: fontDef.headingFamily,
                  fontSize:
                    draft.hero_layout === 'compact'
                      ? isSerifHeading
                        ? '1.02rem'
                        : '0.9rem'
                      : isSerifHeading
                        ? '1.22rem'
                        : '1.02rem',
                  fontWeight: isSerifHeading ? 600 : 700,
                  lineHeight: 1.15,
                  color: palette.textPrimary,
                  letterSpacing: '-0.015em',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {displayTitle}
              </div>
              {draft.hero_layout !== 'compact' && (
                <div
                  style={{
                    fontSize: '0.68rem',
                    color: palette.textSecondary,
                    marginTop: '0.2rem',
                    lineHeight: 1.35,
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {displaySlogan}
                </div>
              )}
            </div>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0.36rem 0.72rem',
              borderRadius: previewBtnRadius,
              backgroundColor: previewPrimary,
              color: previewOnPrimary,
              border:
                draft.surface_style === 'risograph' || draft.surface_style === 'sketch' || draft.surface_style === 'crayon' || draft.surface_style === 'notebook-tab'
                  ? `1.5px solid ${palette.textPrimary}`
                  : undefined,
              borderBottomWidth: draft.surface_style === 'notebook-tab' ? '3px' : undefined,
              outline: draft.surface_style === 'risograph' ? `1px dashed ${previewOnPrimary}` : undefined,
              outlineOffset: draft.surface_style === 'risograph' ? '-3px' : undefined,
              boxShadow:
                draft.surface_style === 'risograph' || draft.surface_style === 'sketch' || draft.surface_style === 'crayon'
                  ? `2px 2px 0px ${palette.textPrimary}`
                  : undefined,
              fontSize: '0.68rem',
              fontWeight: 700,
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            Hubungi Penjual
          </div>
        </div>
        </div>

        {/* Mini Product Cards Grid (Shows Ratio 1:1 / 4:5 / 4:3 + Surface + Font + Density live) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '0.65rem',
          }}
        >
          {[
            { tag: 'TERBARU', name: 'Koleksi Kurasi Edisi Utama', spec: 'Stok Tersedia • Kualitas Pilihan', price: 'Rp 185.000' },
            { tag: 'UNGGULAN', name: 'Paket Signature Studio', spec: 'Siap Kirim • Garansi Resmi', price: 'Rp 320.000' },
          ].map((item, idx) => (
            <div
              key={idx}
              style={{
                backgroundColor: previewCardBg,
                border: previewCardBorder,
                borderRadius: previewRadius,
                boxShadow:
                  draft.surface_style === 'crayon'
                    ? `4px 4px 0px ${idx % 2 === 0 ? '#e0314b' : '#2563eb'}`
                    : previewShadow,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div
                style={{
                  aspectRatio: previewAspect,
                  background: palette.isDark
                    ? `linear-gradient(145deg, ${palette.bgCardHover} 0%, ${palette.bgDeep} 100%)`
                    : `linear-gradient(145deg, ${palette.bgCardHover} 0%, ${palette.bgDeep} 100%)`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    width: '44%',
                    height: '44%',
                    borderRadius: draft.surface_style === 'sharp' ? '3px' : '999px',
                    border: `1px solid ${previewPrimary}`,
                    opacity: 0.45,
                    backgroundColor: previewGlow,
                  }}
                />
                <span
                  style={{
                    position: 'absolute',
                    bottom: '6px',
                    right: '6px',
                    fontSize: '0.56rem',
                    fontWeight: 700,
                    color: palette.textSecondary,
                    backgroundColor: palette.bgCard,
                    border: `1px solid ${palette.borderLight}`,
                    padding: '1px 5px',
                    borderRadius: '4px',
                  }}
                >
                  {draft.card_ratio === 'portrait'
                    ? '4:5'
                    : draft.card_ratio === 'landscape'
                      ? '4:3'
                      : '1:1'}
                </span>
              </div>
              <div style={{ padding: '0.6rem 0.65rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                <span
                  style={{
                    alignSelf: 'flex-start',
                    fontSize: '0.55rem',
                    fontWeight: 700,
                    letterSpacing:
                      draft.surface_style === 'hairline' || draft.surface_style === 'sharp' || draft.surface_style === 'risograph'
                        ? '0.08em'
                        : '0.02em',
                    textTransform: 'uppercase',
                    color: previewPrimary,
                    backgroundColor: previewGlow,
                    border:
                      draft.surface_style === 'sketch'
                        ? `1px dashed ${previewPrimary}`
                        : draft.surface_style === 'crayon' || draft.surface_style === 'risograph'
                          ? `1.5px solid ${palette.textPrimary}`
                          : draft.surface_style === 'notebook-tab'
                            ? `1px solid ${previewPrimary}`
                            : `1px solid ${palette.borderLight}`,
                    borderLeftWidth: draft.surface_style === 'notebook-tab' ? '3px' : undefined,
                    borderBottomStyle: draft.surface_style === 'notebook-tab' ? 'dashed' : undefined,
                    boxShadow: draft.surface_style === 'risograph' ? `2px 2px 0px ${previewPrimary}` : undefined,
                    borderRadius:
                      draft.surface_style === 'hairline' || draft.surface_style === 'sharp' || draft.surface_style === 'risograph'
                        ? '3px'
                        : draft.surface_style === 'sketch'
                          ? '12px 3px 14px 4px'
                          : draft.surface_style === 'notebook-tab'
                            ? '6px 6px 2px 2px'
                            : '999px',
                    padding: '0.1rem 0.36rem',
                  }}
                >
                  {item.tag}
                </span>
                <div
                  style={{
                    fontFamily: fontDef.headingFamily,
                    fontSize: isSerifHeading ? '0.88rem' : '0.76rem',
                    fontWeight: isSerifHeading ? 600 : 700,
                    lineHeight: 1.22,
                    color: palette.textPrimary,
                  }}
                >
                  {item.name}
                </div>
                {draft.card_density !== 'clean' && (
                  <div
                    style={{
                      fontSize: '0.62rem',
                      color: palette.textSecondary,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {item.spec}
                  </div>
                )}
                <div
                  style={{
                    marginTop: '0.2rem',
                    paddingTop: draft.card_density === 'clean' ? '0.1rem' : '0.32rem',
                    borderTop: draft.card_density === 'clean' ? 'none' : `1px solid ${palette.borderLight}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.3rem',
                  }}
                >
                  <div>
                    {draft.card_density === 'detailed' && (
                      <div style={{ fontSize: '0.52rem', color: palette.textSecondary, textTransform: 'uppercase' }}>
                        Harga
                      </div>
                    )}
                    <div
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        color: previewPrimary,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {item.price}
                    </div>
                  </div>
                  {draft.card_density !== 'clean' && (
                    <span
                      style={{
                        fontSize: '0.58rem',
                        fontWeight: 700,
                        color: previewPrimary,
                        border: `1px solid ${palette.borderLight}`,
                        borderRadius: previewBtnRadius,
                        padding: '0.14rem 0.4rem',
                      }}
                    >
                      Detail
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
          </>
        )}

        {/* Active Configuration Pill Summary */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.35rem',
            paddingTop: '0.25rem',
          }}
        >
          {[
            palette.name,
            fontDef.headingLabel,
            SURFACE_STYLES.find((s) => s.id === draft.surface_style)?.name || draft.surface_style,
            previewPage === 'about'
              ? `Tentang Kami: ${ABOUT_LAYOUTS.find((a) => a.id === draft.about_layout)?.name || draft.about_layout}`
              : HERO_LAYOUTS.find((h) => h.id === draft.hero_layout)?.name || draft.hero_layout,
            ...(previewPage === 'catalog'
              ? [CARD_RATIOS.find((r) => r.id === draft.card_ratio)?.ratioLabel || '1 : 1']
              : []),
          ].map((chip, idx) => (
            <span
              key={idx}
              style={{
                fontSize: '0.62rem',
                fontWeight: 600,
                padding: '0.16rem 0.45rem',
                borderRadius: '999px',
                backgroundColor: palette.bgCard,
                border: `1px solid ${palette.borderLight}`,
                color: palette.textSecondary,
              }}
            >
              {chip}
            </span>
          ))}
        </div>
      </div>

      {/* Save Action Footer inside Preview Card */}
      <div
        style={{
          padding: '0.8rem 0.95rem',
          borderTop: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-card)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.6rem',
          flexWrap: 'wrap',
        }}
      >
        <button
          type="button"
          onClick={handleResetDefault}
          disabled={isBusy}
          style={{
            minHeight: '40px',
            padding: '0.45rem 0.8rem',
            borderRadius: '8px',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-deep)',
            color: 'var(--text-primary)',
            fontSize: '0.76rem',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            cursor: isBusy ? 'not-allowed' : 'pointer',
          }}
        >
          <RotateCcw size={13} />
          <span>Reset</span>
        </button>

        <button
          type="button"
          onClick={handleCommitSave}
          disabled={isBusy}
          data-testid="studio-save-theme-btn"
          style={{
            minHeight: '42px',
            padding: '0.5rem 1.15rem',
            borderRadius: '8px',
            border: 'none',
            backgroundColor: 'var(--primary)',
            color: 'var(--on-primary, #ffffff)',
            fontSize: '0.8rem',
            fontWeight: 800,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            cursor: isBusy ? 'wait' : 'pointer',
            boxShadow: '0 4px 12px var(--primary-glow)',
            flex: isMobile ? 1 : undefined,
            justifyContent: 'center',
          }}
        >
          <Save size={14} />
          <span>
            {isBusy
              ? 'Menyimpan...'
              : isDirty
                ? 'Terapkan ke Etalase'
                : 'Simpan Gaya Aktif'}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      {/* Header Explanation + Inspirasi Acak (Surprise Me) */}
      <div style={{ paddingBottom: '0.75rem', borderBottom: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
            <h3 style={{ fontSize: isMobile ? '0.98rem' : '1.08rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
              Studio Tampilan Etalase Dinamis
            </h3>
            {isDirty && (
              <span
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  padding: '0.18rem 0.55rem',
                  borderRadius: '999px',
                  backgroundColor: 'var(--primary-glow)',
                  border: '1px solid var(--primary)',
                  color: 'var(--primary)',
                }}
              >
                Perubahan belum disimpan
              </span>
            )}
          </div>
          <button
            type="button"
            data-testid="studio-surprise-me-btn"
            onClick={handleRandomInspiration}
            disabled={isBusy}
            title="Racik otomatis kombinasi warna, gaya tulisan, dan tata letak yang serasi"
            style={{
              minHeight: isDesktop ? '38px' : '44px',
              padding: isDesktop ? '0.4rem 0.85rem' : '0.45rem 0.95rem',
              borderRadius: '9px',
              border: '1px solid var(--primary)',
              backgroundColor: 'var(--primary-glow)',
              color: 'var(--primary)',
              fontSize: '0.76rem',
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.42rem',
              cursor: isBusy ? 'not-allowed' : 'pointer',
              transition: 'all 0.16s ease',
              whiteSpace: 'nowrap',
            }}
          >
            <Dices size={15} strokeWidth={2} />
            <span>Inspirasi Acak</span>
          </button>
        </div>
        <p style={{ fontSize: isMobile ? '0.75rem' : '0.82rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
          Pilih template cepat 1-klik, coba tombol <strong>Inspirasi Acak</strong> untuk rekomendasi gaya otomatis yang sudah serasi, atau atur warna, tulisan, kartu, dan tata letak sendiri. Pengaturan ini khusus halaman publik dan tidak mengubah mode terang/gelap panel admin.
        </p>

        {lastInspiration && (
          <div
            data-testid="studio-inspiration-banner"
            style={{
              display: 'flex',
              flexDirection: isMobile ? 'column' : 'row',
              alignItems: isMobile ? 'stretch' : 'center',
              justifyContent: 'space-between',
              gap: '0.55rem',
              padding: '0.6rem 0.8rem',
              borderRadius: '10px',
              backgroundColor: 'var(--bg-deep)',
              border: '1px solid var(--border-light)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.45rem', minWidth: 0, flex: 1 }}>
              <Dices size={14} style={{ color: 'var(--primary)', flexShrink: 0, marginTop: '2px' }} />
              <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                <strong style={{ color: 'var(--text-primary)' }}>
                  Inspirasi {lastInspiration.styleName}:
                </strong>{' '}
                {lastInspiration.summary}
                <span style={{ opacity: 0.82 }}> — masih pratinjau, klik lagi untuk gaya lain.</span>
              </div>
            </div>
            {inspirationHistory.length > 0 && (
              <button
                type="button"
                data-testid="studio-inspiration-undo-btn"
                onClick={handleUndoInspiration}
                style={{
                  minHeight: isMobile ? '38px' : '32px',
                  padding: '0.26rem 0.7rem',
                  borderRadius: '7px',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-primary)',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.32rem',
                  cursor: 'pointer',
                  flexShrink: 0,
                  alignSelf: isMobile ? 'flex-start' : 'center',
                }}
              >
                <Undo2 size={12} />
                <span>Gaya Sebelumnya</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main Split: Left Studio Controls + Right Live Preview (Desktop) | Preview on top on Mobile/Tablet */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isDesktop ? 'minmax(0, 1.35fr) minmax(300px, 0.95fr)' : 'minmax(0, 1fr)',
          gap: isDesktop ? '1.35rem' : '1.1rem',
          alignItems: 'start',
        }}
      >
        {!isDesktop && renderLivePreview()}

        {/* Studio Controls Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', minWidth: 0 }}>
          {/* 5-Axis Segmented Tab Bar */}
          <div
            role="tablist"
            aria-label="Sumbu kustomisasi tampilan etalase"
            style={{
              display: isMobile ? 'grid' : 'flex',
              gridTemplateColumns: isMobile ? 'repeat(5, minmax(0, 1fr))' : undefined,
              flexWrap: isMobile ? undefined : 'wrap',
              gap: '0.28rem',
              padding: '0.28rem',
              borderRadius: '11px',
              backgroundColor: 'var(--bg-deep)',
              border: '1px solid var(--border-light)',
            }}
          >
            {STUDIO_TABS.map(({ id, label, shortLabel, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(id)}
                  style={{
                    flex: isMobile ? undefined : '1 1 auto',
                    minHeight: '42px',
                    padding: isMobile ? '0.35rem 0.2rem' : '0.4rem 0.55rem',
                    borderRadius: '8px',
                    border: active ? '1px solid var(--primary)' : '1px solid transparent',
                    backgroundColor: active ? 'var(--bg-card)' : 'transparent',
                    color: active ? 'var(--primary)' : 'var(--text-secondary)',
                    fontSize: isMobile ? '0.67rem' : '0.72rem',
                    fontWeight: active ? 800 : 600,
                    display: 'flex',
                    flexDirection: isMobile ? 'column' : 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: isMobile ? '0.2rem' : '0.3rem',
                    cursor: 'pointer',
                    boxShadow: active ? '0 2px 8px rgba(0,0,0,0.06)' : 'none',
                    transition: 'all 0.16s ease',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Icon size={isMobile ? 14 : 13} strokeWidth={active ? 2.3 : 1.9} />
                  <span>{isMobile ? shortLabel : label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: CANVA-STYLE STARTER TEMPLATES */}
          {activeTab === 'templates' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
              {/* Niche Category Filter Pills */}
              <div
                role="group"
                aria-label="Filter kategori template etalase"
                style={{
                  display: 'flex',
                  flexWrap: isMobile ? 'nowrap' : 'wrap',
                  overflowX: isMobile ? 'auto' : 'visible',
                  gap: '0.4rem',
                  paddingBottom: isMobile ? '0.15rem' : 0,
                  WebkitOverflowScrolling: 'touch',
                }}
              >
                {TEMPLATE_CATEGORIES.map((cat) => {
                  const activeCat = templateCategory === cat.id;
                  const count =
                    cat.id === 'all'
                      ? THEME_STUDIO_TEMPLATES.length
                      : THEME_STUDIO_TEMPLATES.filter((t) => t.category === cat.id).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      aria-pressed={activeCat}
                      onClick={() => setTemplateCategory(cat.id)}
                      style={{
                        minHeight: isDesktop ? '34px' : '44px',
                        padding: isDesktop ? '0.32rem 0.72rem' : '0.45rem 0.85rem',
                        borderRadius: '999px',
                        border: activeCat ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                        backgroundColor: activeCat ? 'var(--primary)' : 'var(--bg-card)',
                        color: activeCat ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                        fontSize: '0.73rem',
                        fontWeight: activeCat ? 700 : 600,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                        transition: 'all 0.16s ease',
                      }}
                    >
                      <span>{cat.label}</span>
                      <span
                        style={{
                          fontSize: '0.66rem',
                          fontWeight: 700,
                          opacity: activeCat ? 0.92 : 0.78,
                        }}
                      >
                        ({count})
                      </span>
                    </button>
                  );
                })}
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))',
                  gap: '0.75rem',
                }}
              >
                {visibleTemplates.map((tpl) => {
                  const tplPal = PALETTE_MAP[tpl.config.palette];
                  const tplFont = FONT_PAIRING_MAP[tpl.config.font_pairing];
                  const tplResolvedAccent = tpl.config.accent_color
                    ? resolveAccessibleAccent(tpl.config.accent_color, tplPal.id)
                    : null;
                  const tplAccent = tplResolvedAccent ? tplResolvedAccent.primary : tplPal.primary;
                  const isSelected = draft.template_id === tpl.id;
                  const isSerifTpl =
                    tpl.config.font_pairing === 'editorial' ||
                    tpl.config.font_pairing === 'artisanal' ||
                    tpl.config.font_pairing === 'classic';
                  const ratioShort =
                    CARD_RATIOS.find((r) => r.id === tpl.config.card_ratio)?.ratioLabel || '1 : 1';
                  const surfaceShort =
                    SURFACE_STYLES.find((s) => s.id === tpl.config.surface_style)?.name ||
                    tpl.config.surface_style;

                  const tplBorderRadius =
                    tpl.config.surface_style === 'crayon'
                      ? '18px 13px 20px 12px / 13px 20px 12px 18px'
                      : tpl.config.surface_style === 'sketch'
                        ? '185px 10px 165px 11px / 10px 165px 11px 185px'
                        : tpl.config.surface_style === 'sharp' || tpl.config.surface_style === 'risograph'
                          ? '5px'
                          : tpl.config.surface_style === 'notebook-tab'
                            ? '10px 10px 5px 5px'
                            : '12px';
                  const tplBorder = isSelected
                    ? `2px solid ${tplAccent}`
                    : tpl.config.surface_style === 'crayon' || tpl.config.surface_style === 'sketch' || tpl.config.surface_style === 'risograph'
                      ? `2px solid ${tplPal.textPrimary}`
                      : tpl.config.surface_style === 'notebook-tab'
                        ? `1.5px solid ${tplPal.textPrimary}`
                        : '1px solid var(--border-light)';
                  const tplShadow = isSelected
                    ? `0 0 0 3px ${tplAccent}22`
                    : tpl.config.surface_style === 'crayon' || tpl.config.surface_style === 'risograph'
                      ? `4px 4px 0px ${tplAccent}`
                      : tpl.config.surface_style === 'sketch'
                        ? `3px 3px 0px ${tplPal.isDark ? 'rgba(244,241,230,0.38)' : 'rgba(26,25,22,0.58)'}`
                        : tpl.config.surface_style === 'notebook-tab'
                          ? `0 3px 0 ${tplPal.isDark ? 'rgba(255,255,255,0.28)' : 'rgba(26,25,22,0.34)'}`
                          : '0 2px 10px rgba(0,0,0,0.06)';

                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      data-template-id={tpl.id}
                      onClick={() => handleApplyTemplate(tpl.id, tpl.config)}
                      style={{
                        textAlign: 'left',
                        padding: '0.9rem 1rem',
                        borderRadius: tplBorderRadius,
                        border: tplBorder,
                        backgroundColor: tplPal.bgCard,
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.5rem',
                        boxShadow: tplShadow,
                        transition: 'all 0.18s ease',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.5rem', width: '100%' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0, flex: 1 }}>
                          {renderHonestColorChips(tplPal, tplAccent)}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.12rem', minWidth: 0 }}>
                            <span
                              style={{
                                fontFamily: tplFont.headingFamily,
                                fontSize: isSerifTpl ? '1.05rem' : '0.92rem',
                                fontWeight: isSerifTpl ? 700 : 800,
                                color: tplPal.textPrimary,
                                lineHeight: 1.2,
                              }}
                            >
                              {tpl.name}
                            </span>
                            <span
                              style={{
                                fontSize: '0.6rem',
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                letterSpacing: '0.07em',
                                color: tplPal.textSecondary,
                              }}
                            >
                              {tpl.vibe}
                            </span>
                          </div>
                        </div>
                        {isSelected && (
                          <span
                            style={{
                              fontSize: '0.6rem',
                              fontWeight: 700,
                              textTransform: 'uppercase',
                              letterSpacing: '0.06em',
                              color: tplAccent,
                              backgroundColor: `${tplAccent}18`,
                              border: `1px solid ${tplAccent}`,
                              padding: '0.16rem 0.48rem',
                              borderRadius: '999px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.2rem',
                              flexShrink: 0,
                            }}
                          >
                            <CheckCircle2 size={10} />
                            Dipilih
                          </span>
                        )}
                      </div>
                      <p
                        style={{
                          margin: 0,
                          fontSize: '0.74rem',
                          lineHeight: 1.45,
                          color: tplPal.textSecondary,
                        }}
                      >
                        {tpl.desc}
                      </p>
                      <div
                        style={{
                          marginTop: 'auto',
                          paddingTop: '0.35rem',
                          borderTop: `1px solid ${tplPal.borderLight}`,
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '0.3rem',
                          fontSize: '0.62rem',
                          fontWeight: 600,
                          color: tplPal.textSecondary,
                        }}
                      >
                        <span>{tplFont.headingLabel}</span>
                        <span aria-hidden="true">/</span>
                        <span>{ratioShort}</span>
                        <span aria-hidden="true">/</span>
                        <span>{surfaceShort}</span>
                      </div>
                    </button>
                  );
                })}

                {templateCategory === 'all' && (
                  <button
                    type="button"
                    data-testid="studio-surprise-me-card"
                    onClick={handleRandomInspiration}
                    disabled={isBusy}
                    style={{
                      textAlign: 'left',
                      padding: '0.9rem 1rem',
                      borderRadius: '12px',
                      border: '1.5px dashed var(--primary)',
                      backgroundColor: 'var(--primary-glow)',
                      cursor: isBusy ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.5rem',
                      transition: 'all 0.18s ease',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                      <div
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '8px',
                          backgroundColor: 'var(--bg-card)',
                          border: '1px solid var(--border-light)',
                          color: 'var(--primary)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <Dices size={16} strokeWidth={2} />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem' }}>
                        <span style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.2 }}>
                          Inspirasi Acak
                        </span>
                        <span
                          style={{
                            fontSize: '0.6rem',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: '0.07em',
                            color: 'var(--primary)',
                          }}
                        >
                          Rekomendasi Otomatis
                        </span>
                      </div>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.74rem', lineHeight: 1.45, color: 'var(--text-secondary)' }}>
                      Bingung menentukan gaya? Klik untuk meracik paduan warna, tulisan, bingkai kartu, dan kanvas yang sudah dijamin serasi.
                    </p>
                    <div
                      style={{
                        marginTop: 'auto',
                        paddingTop: '0.35rem',
                        borderTop: '1px solid var(--border-light)',
                        fontSize: '0.62rem',
                        fontWeight: 700,
                        color: 'var(--primary)',
                      }}
                    >
                      Pratinjau aman · Tidak langsung mengubah etalase
                    </div>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: COLOR PALETTE + CUSTOM ACCENT WITH AUTO-WCAG AA GUARD */}
          {activeTab === 'color' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.55rem' }}>
                  1. Palet Warna Dasar (Terang &amp; Gelap)
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))',
                    gap: '0.6rem',
                  }}
                >
                  {PUBLIC_PALETTES.map((p) => {
                    const active = draft.palette === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => updateAxis('palette', p.id as PublicPaletteId)}
                        style={{
                          textAlign: 'left',
                          padding: '0.75rem 0.85rem',
                          borderRadius: '10px',
                          border: active ? `2px solid ${p.primary}` : '1px solid var(--border-light)',
                          backgroundColor: p.bgCard,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.65rem',
                          transition: 'all 0.16s ease',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                          {renderHonestColorChips(p, p.primary)}
                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: '0.84rem',
                                fontWeight: 800,
                                color: p.textPrimary,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {p.name}
                            </div>
                            <div
                              style={{
                                fontSize: '0.68rem',
                                color: p.textSecondary,
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden',
                                lineHeight: 1.35,
                                marginTop: '0.12rem',
                              }}
                            >
                              {p.isDark ? 'Gelap' : 'Terang'} · {p.desc}
                            </div>
                          </div>
                        </div>
                        {active && (
                          <Check size={16} style={{ color: p.primary, flexShrink: 0 }} />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Accent Color with Live WCAG AA Guard */}
              <div
                style={{
                  padding: '0.95rem 1rem',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                      <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                        2. Warna Aksen Merek (Opsional)
                      </div>
                      <span
                        style={{
                          fontSize: '0.62rem',
                          fontWeight: 700,
                          padding: '0.12rem 0.45rem',
                          borderRadius: '999px',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {palette.isDark ? 'Kurasi Mode Gelap' : 'Kurasi Mode Terang'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.18rem', lineHeight: 1.45 }}>
                      Cukup pilih 1 warna merek utama — warna tombol, hover, sorotan lembut, dan kontras teks diturunkan otomatis agar selalu selaras.
                    </div>
                  </div>
                  {draft.accent_color && (
                    <button
                      type="button"
                      onClick={() => updateAxis('accent_color', '')}
                      style={{
                        minHeight: '32px',
                        padding: '0.25rem 0.65rem',
                        borderRadius: '6px',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-deep)',
                        color: 'var(--text-primary)',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Pakai Bawaan Palet
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                  {modeAccentSwatches.map((sw) => {
                    const isActive = draft.accent_color.toLowerCase() === sw.hex.toLowerCase();
                    return (
                      <button
                        key={sw.hex}
                        type="button"
                        title={`${sw.name} (${sw.hex})`}
                        aria-label={`Pilih warna aksen ${sw.name}`}
                        aria-pressed={isActive}
                        onClick={() => updateAxis('accent_color', sw.hex)}
                        style={{
                          width: isMobile ? '38px' : '34px',
                          height: isMobile ? '38px' : '34px',
                          borderRadius: '999px',
                          backgroundColor: sw.hex,
                          border: isActive
                            ? '2.5px solid var(--text-primary)'
                            : '1.5px solid color-mix(in srgb, var(--text-primary) 26%, transparent)',
                          outline: isActive ? '2px solid var(--bg-card)' : 'none',
                          outlineOffset: '-4px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: palette.isDark ? '#120b0f' : '#ffffff',
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                      >
                        {isActive && <Check size={14} strokeWidth={2.8} />}
                      </button>
                    );
                  })}

                  <label
                    style={{
                      minHeight: '36px',
                      padding: '0.2rem 0.65rem',
                      borderRadius: '999px',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-deep)',
                      color: 'var(--text-primary)',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="color"
                      aria-label="Pilih warna aksen bebas"
                      value={draft.accent_color || palette.primary}
                      onChange={(e) => updateAxis('accent_color', e.target.value.toLowerCase())}
                      style={{
                        width: '20px',
                        height: '20px',
                        border: 'none',
                        background: 'none',
                        padding: 0,
                        cursor: 'pointer',
                      }}
                    />
                    <span>{draft.accent_color ? draft.accent_color.toUpperCase() : 'Warna Kustom'}</span>
                  </label>
                </div>

                {resolvedAccent && (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.5rem',
                      padding: '0.6rem 0.75rem',
                      borderRadius: '8px',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)',
                      fontSize: '0.72rem',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <ShieldCheck size={14} style={{ color: 'var(--status-success-text, #047857)', flexShrink: 0 }} />
                      <span>
                        Kontras terkalibrasi WCAG {resolvedAccent.contrastOnPrimary >= 7 ? 'AAA' : 'AA'} (tombol{' '}
                        <strong style={{ color: 'var(--text-primary)' }}>{resolvedAccent.contrastOnPrimary}:1</strong>, teks{' '}
                        <strong style={{ color: 'var(--text-primary)' }}>{resolvedAccent.contrastOnCard}:1</strong>)
                        {resolvedAccent.adjusted ? ' — kecerahan disesuaikan otomatis agar tajam dibaca tanpa memudarkan warna.' : '.'}
                      </span>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        flexWrap: 'wrap',
                        padding: '0.35rem 0.5rem',
                        borderRadius: '7px',
                        backgroundColor: palette.bgCard,
                        border: `1px solid ${palette.borderLight}`,
                      }}
                    >
                      <span style={{ fontSize: '0.66rem', fontWeight: 700, color: palette.textSecondary }}>
                        Turunan otomatis:
                      </span>
                      {(
                        [
                          { label: 'Utama', bg: resolvedAccent.primary, fg: resolvedAccent.onPrimary },
                          { label: 'Hover', bg: resolvedAccent.primaryHover, fg: resolvedAccent.onPrimary },
                          { label: 'Sorotan', bg: resolvedAccent.primaryGlow, fg: resolvedAccent.primary },
                        ] as const
                      ).map((tone) => (
                        <span
                          key={tone.label}
                          style={{
                            fontSize: '0.62rem',
                            fontWeight: 700,
                            padding: '0.14rem 0.45rem',
                            borderRadius: '6px',
                            backgroundColor: tone.bg,
                            color: tone.fg,
                            border: `1px solid ${palette.borderLight}`,
                          }}
                        >
                          {tone.label}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: TYPOGRAPHY PAIRINGS */}
          {activeTab === 'typography' && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))',
                gap: '0.7rem',
              }}
            >
              {FONT_PAIRINGS.map((fp) => {
                const active = draft.font_pairing === fp.id;
                return (
                  <button
                    key={fp.id}
                    type="button"
                    onClick={() => updateAxis('font_pairing', fp.id as FontPairingId)}
                    style={{
                      textAlign: 'left',
                      padding: '0.9rem 1rem',
                      borderRadius: '11px',
                      border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-card)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.45rem',
                      transition: 'all 0.16s ease',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', width: '100%' }}>
                      <span
                        style={{
                          fontFamily: fp.headingFamily,
                          fontSize: '1.35rem',
                          fontWeight: 600,
                          lineHeight: 1.1,
                          color: 'var(--text-primary)',
                        }}
                      >
                        Aa — {fp.name}
                      </span>
                      {active && <CheckCircle2 size={16} style={{ color: 'var(--primary)', flexShrink: 0 }} />}
                    </div>
                    <div
                      style={{
                        fontFamily: fp.bodyFamily,
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        color: 'var(--primary)',
                      }}
                    >
                      {fp.headingLabel} + {fp.bodyLabel}
                    </div>
                    <p style={{ margin: 0, fontSize: '0.73rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                      {fp.tagline}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {/* TAB 4: SURFACE & COMPONENT CRAFT + CURATED PAGE CANVAS */}
          {activeTab === 'surface' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
              <div>
                <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.55rem' }}>
                  1. Gaya Permukaan Kartu &amp; Kontrol
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))',
                    gap: '0.7rem',
                  }}
                >
                  {SURFACE_STYLES.map((st) => {
                    const active = draft.surface_style === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => updateAxis('surface_style', st.id as SurfaceStyleId)}
                        style={{
                          textAlign: 'left',
                          padding: '0.9rem 1rem',
                          borderRadius: '11px',
                          border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-card)',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.5rem',
                          transition: 'all 0.16s ease',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', width: '100%' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                            <span
                              aria-hidden="true"
                              style={{
                                width: '28px',
                                height: '28px',
                                borderRadius: st.previewRadius,
                                border: `${st.previewBorderWidth} solid ${st.id === 'sketch' || st.id === 'crayon' || st.id === 'risograph' || st.id === 'notebook-tab' ? 'var(--text-primary)' : 'var(--primary)'}`,
                                borderLeftWidth: st.id === 'notebook-tab' ? '4px' : undefined,
                                borderLeftColor: st.id === 'notebook-tab' ? 'var(--primary)' : undefined,
                                outline: st.id === 'risograph' ? '1px dashed var(--primary)' : undefined,
                                outlineOffset: st.id === 'risograph' ? '-4px' : undefined,
                                backgroundColor:
                                  st.id === 'glass' ? 'var(--primary-glow)' : 'var(--bg-deep)',
                                boxShadow:
                                  st.id === 'elevated'
                                    ? '0 4px 10px rgba(0,0,0,0.14)'
                                    : st.id === 'crayon'
                                      ? '3px 3px 0px #e0314b'
                                      : st.id === 'sketch'
                                        ? '3px 3px 0px var(--text-primary)'
                                        : st.id === 'risograph'
                                          ? '3px 3px 0px var(--primary)'
                                          : st.id === 'notebook-tab'
                                            ? '0 3px 0 var(--border-hover)'
                                            : 'none',
                                flexShrink: 0,
                              }}
                            />
                            <span style={{ fontSize: '0.86rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                              {st.name}
                            </span>
                          </div>
                          {active && <CheckCircle2 size={16} style={{ color: 'var(--primary)', flexShrink: 0 }} />}
                        </div>
                        <p style={{ margin: 0, fontSize: '0.73rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                          {st.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 1B. Variasi Ornamen Puncak Hero & Poster */}
              <div
                style={{
                  padding: '0.9rem 1rem',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-deep)',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.6rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    Ornamen Puncak Hero &amp; Poster
                  </div>
                  <span style={{ fontSize: '0.69rem', color: 'var(--text-secondary)' }}>
                    Tersinkron ke Hero, Kartu Story PNG, &amp; Poster QR
                  </span>
                </div>
                <div
                  role="radiogroup"
                  aria-label="Pilih ornamen puncak hero dan poster"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: isMobile ? 'repeat(2, minmax(0, 1fr))' : 'repeat(3, minmax(0, 1fr))',
                    gap: '0.55rem',
                  }}
                >
                  {ACCENT_ORNAMENT_PRESETS.map((orn) => {
                    const currentOrn: AccentOrnamentId = draft.accent_ornament || 'auto';
                    const active = currentOrn === orn.id;
                    const resolvedPreview =
                      orn.id === 'auto'
                        ? resolveEffectiveTopOrnament(draft.surface_style, 'auto')
                        : orn.id;
                    return (
                      <button
                        key={orn.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-ornament-option={orn.id}
                        onClick={() => updateAxis('accent_ornament', orn.id)}
                        style={{
                          minHeight: '44px',
                          textAlign: 'left',
                          padding: '0.55rem 0.7rem',
                          borderRadius: '9px',
                          border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-card)',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'center',
                          gap: '0.35rem',
                          transition: 'border-color 0.16s ease, background-color 0.16s ease',
                        }}
                      >
                        <div
                          aria-hidden="true"
                          style={{
                            width: '100%',
                            height: '6px',
                            borderRadius: '3px',
                            overflow: 'hidden',
                            backgroundColor: resolvedPreview === 'none' ? palette.borderLight : 'transparent',
                            opacity: resolvedPreview === 'none' ? 0.45 : 1,
                            position: 'relative',
                          }}
                        >
                          {resolvedPreview === 'crayon-ribbon' && (
                            <div
                              style={{
                                width: '100%',
                                height: '100%',
                                background:
                                  'linear-gradient(90deg, #e0314b 0% 25%, #eab308 25% 50%, #2563eb 50% 75%, #1f8a5b 75% 100%)',
                              }}
                            />
                          )}
                          {resolvedPreview === 'sketch-wave' && (
                            <div
                              style={{
                                width: '100%',
                                height: '100%',
                                backgroundColor: previewPrimary,
                                WebkitMaskImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='36' height='6' viewBox='0 0 36 6'%3E%3Cpath d='M0 3 Q 4.5 0.5, 9 3 T 18 3 T 27 3 T 36 3' fill='none' stroke='%23000' stroke-width='1.9' stroke-linecap='round'/%3E%3C/svg%3E")`,
                                maskImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='36' height='6' viewBox='0 0 36 6'%3E%3Cpath d='M0 3 Q 4.5 0.5, 9 3 T 18 3 T 27 3 T 36 3' fill='none' stroke='%23000' stroke-width='1.9' stroke-linecap='round'/%3E%3C/svg%3E")`,
                                WebkitMaskRepeat: 'repeat-x',
                                maskRepeat: 'repeat-x',
                              }}
                            />
                          )}
                          {resolvedPreview === 'riso-stripe' && (
                            <div
                              style={{
                                width: '100%',
                                height: '100%',
                                background: `repeating-linear-gradient(-45deg, ${previewPrimary} 0px, ${previewPrimary} 4px, transparent 4px, transparent 8px)`,
                              }}
                            />
                          )}
                          {resolvedPreview === 'notebook-tabs' && (
                            <div
                              style={{
                                width: '100%',
                                height: '100%',
                                background: `linear-gradient(90deg, ${previewPrimary} 0% 34%, transparent 34% 38%, ${palette.textPrimary} 38% 68%, transparent 68% 72%, ${previewPrimary} 72% 94%, transparent 94% 100%)`,
                              }}
                            />
                          )}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.35rem' }}>
                          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.2 }}>
                            {orn.label}
                          </span>
                          {active && <CheckCircle2 size={14} style={{ color: 'var(--primary)', flexShrink: 0 }} />}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p style={{ margin: 0, fontSize: '0.7rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                  {(ACCENT_ORNAMENT_PRESETS.find((o) => o.id === (draft.accent_ornament || 'auto')) || ACCENT_ORNAMENT_PRESETS[0]).desc}
                </p>
              </div>

              <div>
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.55rem' }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    2. Kanvas Latar Belakang Halaman
                  </div>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                    Ringan (0 KB kuota), adaptif mode terang &amp; gelap
                  </span>
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))',
                    gap: '0.7rem',
                  }}
                >
                  {CANVAS_BG_PRESETS.map((cv) => {
                    const active = draft.canvas_bg === cv.id;
                    return (
                      <button
                        key={cv.id}
                        type="button"
                        data-canvas-option={cv.id}
                        onClick={() => updateAxis('canvas_bg', cv.id as CanvasBgId)}
                        style={{
                          textAlign: 'left',
                          padding: '0.85rem 0.95rem',
                          borderRadius: '11px',
                          border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-card)',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.5rem',
                          transition: 'all 0.16s ease',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', width: '100%' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                            <span
                              aria-hidden="true"
                              style={{
                                width: '40px',
                                height: '30px',
                                borderRadius: '7px',
                                border: `1px solid ${palette.borderLight}`,
                                ...buildCanvasPreviewStyle(cv.id, palette, previewPrimary, previewCanvasIntensity),
                                flexShrink: 0,
                              }}
                            />
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.2 }}>
                                {cv.name}
                              </div>
                              <span
                                style={{
                                  display: 'inline-block',
                                  marginTop: '0.18rem',
                                  fontSize: '0.63rem',
                                  fontWeight: 700,
                                  padding: '0.08rem 0.42rem',
                                  borderRadius: '999px',
                                  backgroundColor: active ? 'var(--primary-glow)' : 'var(--bg-deep)',
                                  color: active ? 'var(--primary)' : 'var(--text-secondary)',
                                }}
                              >
                                {cv.tag}
                              </span>
                            </div>
                          </div>
                          {active && <CheckCircle2 size={16} style={{ color: 'var(--primary)', flexShrink: 0 }} />}
                        </div>
                        <p style={{ margin: 0, fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                          {cv.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2B. Intensitas Motif Kanvas */}
              <div
                style={{
                  padding: '0.9rem 1rem',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-deep)',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.6rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    Intensitas Motif Kanvas
                  </div>
                  <span style={{ fontSize: '0.69rem', color: 'var(--text-secondary)' }}>
                    {draft.canvas_bg === 'solid'
                      ? 'Pilih motif selain Polos Bersih untuk melihat efek'
                      : 'Mengatur tingkat ketegasan tekstur halaman & poster'}
                  </span>
                </div>
                <div
                  role="radiogroup"
                  aria-label="Pilih intensitas motif kanvas"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                    gap: '0.5rem',
                  }}
                >
                  {CANVAS_INTENSITY_PRESETS.map((lvl) => {
                    const active = previewCanvasIntensity === lvl.id;
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-canvas-intensity-option={lvl.id}
                        onClick={() => updateAxis('canvas_intensity', lvl.id)}
                        style={{
                          minHeight: '44px',
                          padding: '0.55rem 0.65rem',
                          borderRadius: '9px',
                          border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: active ? 'var(--primary-glow)' : 'var(--bg-card)',
                          color: active ? 'var(--primary)' : 'var(--text-primary)',
                          fontSize: '0.78rem',
                          fontWeight: active ? 800 : 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.35rem',
                          opacity: draft.canvas_bg === 'solid' && !active ? 0.65 : 1,
                          transition: 'all 0.16s ease',
                        }}
                      >
                        {active && <Check size={14} />}
                        <span>{lvl.label}</span>
                      </button>
                    );
                  })}
                </div>
                <p style={{ margin: 0, fontSize: '0.7rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                  {(CANVAS_INTENSITY_PRESETS.find((l) => l.id === previewCanvasIntensity) || CANVAS_INTENSITY_PRESETS[1]).desc}
                </p>
              </div>
            </div>
          )}

          {/* TAB 5: LAYOUT (HERO STYLE + CARD RATIO + CARD DENSITY) */}
          {activeTab === 'layout' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
              {/* 5A. Hero Layout */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.55rem' }}>
                  <Columns2 size={15} style={{ color: 'var(--primary)' }} />
                  <span>Tata Letak Header Etalase</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, minmax(0, 1fr))', gap: '0.6rem' }}>
                  {HERO_LAYOUTS.map((hl) => {
                    const active = draft.hero_layout === hl.id;
                    return (
                      <button
                        key={hl.id}
                        type="button"
                        onClick={() => {
                          setPreviewPage('catalog');
                          updateAxis('hero_layout', hl.id as HeroLayoutId);
                        }}
                        style={{
                          textAlign: 'left',
                          padding: '0.8rem 0.9rem',
                          borderRadius: '10px',
                          border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-card)',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.35rem',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', width: '100%' }}>
                          <span style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)' }}>{hl.name}</span>
                          {active && <Check size={14} style={{ color: 'var(--primary)', flexShrink: 0 }} />}
                        </div>
                        <span style={{ fontSize: '0.71rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>{hl.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5B. Card Photo Ratio */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.55rem' }}>
                  <Square size={15} style={{ color: 'var(--primary)' }} />
                  <span>Rasio Foto Kartu Produk</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, minmax(0, 1fr))', gap: '0.6rem' }}>
                  {CARD_RATIOS.map((cr) => {
                    const active = draft.card_ratio === cr.id;
                    return (
                      <button
                        key={cr.id}
                        type="button"
                        onClick={() => {
                          setPreviewPage('catalog');
                          updateAxis('card_ratio', cr.id as CardRatioId);
                        }}
                        style={{
                          textAlign: 'left',
                          padding: '0.8rem 0.9rem',
                          borderRadius: '10px',
                          border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-card)',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.35rem',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', width: '100%' }}>
                          <span style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)' }}>{cr.name}</span>
                          <span
                            style={{
                              fontSize: '0.66rem',
                              fontWeight: 700,
                              padding: '0.12rem 0.42rem',
                              borderRadius: '6px',
                              backgroundColor: active ? 'var(--primary)' : 'var(--bg-deep)',
                              color: active ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                            }}
                          >
                            {cr.ratioLabel}
                          </span>
                        </div>
                        <span style={{ fontSize: '0.71rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>{cr.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5C. Card Metadata Density */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.55rem' }}>
                  <LayoutGrid size={15} style={{ color: 'var(--primary)' }} />
                  <span>Kepadatan Informasi Kartu</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, minmax(0, 1fr))', gap: '0.6rem' }}>
                  {CARD_DENSITIES.map((cd) => {
                    const active = draft.card_density === cd.id;
                    return (
                      <button
                        key={cd.id}
                        type="button"
                        onClick={() => {
                          setPreviewPage('catalog');
                          updateAxis('card_density', cd.id as CardDensityId);
                        }}
                        style={{
                          textAlign: 'left',
                          padding: '0.8rem 0.9rem',
                          borderRadius: '10px',
                          border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-card)',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.35rem',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', width: '100%' }}>
                          <span style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)' }}>{cd.name}</span>
                          {active && <Check size={14} style={{ color: 'var(--primary)', flexShrink: 0 }} />}
                        </div>
                        <span style={{ fontSize: '0.71rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>{cd.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5D. Dedicated Tentang Kami Page Layout (Single Source of Truth) */}
              <div
                id="studio-about-layout-section"
                ref={aboutLayoutSectionRef}
                style={{
                  borderTop: '1px solid var(--border-light)',
                  paddingTop: '1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem',
                }}
              >
                <SharedAboutLayoutPicker
                  value={draft.about_layout}
                  formFactor={formFactor}
                  helperText="Berlaku serentak untuk halaman Tentang Kami publik di Desktop, Tablet, dan Mobile. Klik pilihan untuk langsung melihat hasilnya di pratinjau."
                  onChange={(nextAbout: AboutLayoutId) => {
                    setPreviewPage('about');
                    updateAxis('about_layout', nextAbout);
                  }}
                />
                {!isDesktop && (
                  <button
                    type="button"
                    data-scroll-about-preview="true"
                    onClick={() => {
                      setPreviewPage('about');
                      previewCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    style={{
                      minHeight: '44px',
                      padding: '0.5rem 0.9rem',
                      borderRadius: '9px',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-deep)',
                      color: 'var(--text-primary)',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.4rem',
                      cursor: 'pointer',
                    }}
                  >
                    <ArrowUp size={14} />
                    <span>Lihat Pratinjau Tentang Kami di Atas</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {isDesktop && renderLivePreview()}
      </div>
    </div>
  );
};
