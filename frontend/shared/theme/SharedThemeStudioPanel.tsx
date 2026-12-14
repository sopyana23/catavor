import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Columns2,
  Dices,
  Frame,
  LayoutGrid,
  Layers,
  Maximize2,
  Monitor,
  Palette,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  ShoppingBag,
  Package,
  Smartphone,
  Sparkles,
  Square,
  Type,
  Undo2,
} from 'lucide-react';
import {
  ABOUT_LAYOUTS,
  ACCENT_ORNAMENT_PRESETS,
  BADGE_STYLE_PRESETS,
  CANVAS_BG_PRESETS,
  CANVAS_INTENSITY_PRESETS,
  CARD_CTA_STYLE_PRESETS,
  CARD_CUSTOM_RATIO_MAX,
  CARD_CUSTOM_RATIO_MIN,
  CARD_CUSTOM_WIDTH_MAX,
  CARD_CUSTOM_WIDTH_MIN,
  CARD_DENSITIES,
  CARD_ELEVATION_PRESETS,
  CARD_IMAGE_FITS,
  CARD_MOTION_PRESETS,
  CARD_ORIENTATIONS,
  CARD_RADIUS_PRESETS,
  CARD_RATIOS,
  CARD_SIZES,
  CARD_TEXT_ALIGN_PRESETS,
  COVER_RATIO_PRESETS,
  DETAIL_SURFACE_PRESETS,
  FONT_PAIRINGS,
  FONT_PAIRING_MAP,
  GRID_GAP_PRESETS,
  HERO_LAYOUTS,
  MOBILE_COLUMN_PRESETS,
  PALETTE_MAP,
  PUBLIC_PALETTES,
  SURFACE_STYLES,
  TEMPLATE_CATEGORIES,
  THEME_STUDIO_TEMPLATES,
  defaultStorefrontThemeConfig,
  ensureFontPairingLoaded,
  generateRandomThemeInspiration,
  getCuratedAccentSwatches,
  hasAdvancedCardCustomizations,
  normalizeHexColorInput,
  normalizeStorefrontThemeConfig,
  resolveAccessibleAccent,
  resolveCardRatioDisplayLabel,
  resolveCoverObjectPosition,
  resolveEffectiveCardAspectCss,
  resolveEffectiveCardHeightFactor,
  resolveEffectiveCardMinWidthPx,
  resolveEffectiveTopOrnament,
  resolveStoreLogoRadius,
  resolveStudioPreviewGridLayout,
  sanitizeCardCustomRatio,
  sanitizeCardCustomWidth,
  type AboutLayoutId,
  type AccentOrnamentId,
  type BadgeStyleId,
  type CanvasBgId,
  type CanvasIntensityId,
  type CardCTAStyleId,
  type CardDensityId,
  type CardElevationId,
  type CardImageFitId,
  type CardMotionId,
  type CardOrientationId,
  type CardRadiusId,
  type CardRatioId,
  type CardSizeId,
  type CardTextAlignId,
  type CoverRatioId,
  type DetailSurfaceId,
  type FontPairingId,
  type GridGapId,
  type HeroLayoutId,
  type MobileColumnsId,
  type PaletteDefinition,
  type PublicPaletteId,
  type RandomThemeInspirationResult,
  type StorefrontThemeConfig,
  type SurfaceStyleId,
  type TemplateCategoryId,
} from './storefrontThemeStudio';
import { SharedAboutLayoutPicker } from './SharedAboutLayoutPicker';
import { SharedAboutPagePreviewCanvas } from './SharedAboutPagePreview';
import { buildStorefrontCanvasPreviewStyle as buildCanvasPreviewStyle } from './aboutPagePreviewHelpers';

export type ThemeStudioFormFactor = 'desktop' | 'tablet' | 'mobile';
export type StudioAxisTab = 'templates' | 'color' | 'typography' | 'surface' | 'layout';

export interface ThemeStudioFocusRequest {
  tab: StudioAxisTab;
  previewPage?: 'catalog' | 'about';
  section?: 'about_layout';
  nonce: number;
}

export type StudioSection = 'palette' | 'accent' | 'fonts' | 'surface' | 'ornament' | 'canvas' | 'detail'
  | 'header' | 'desktop' | 'phone' | 'ratio' | 'density' | 'advanced' | 'about';

export interface MobileStudioProps {
  draft: StorefrontThemeConfig;
  persisted: StorefrontThemeConfig;
  title: string;
  slug: string;
  busy: boolean;
  dirty: boolean;
  invalidAccent: boolean;
  sample: boolean;
  axis: StudioAxisTab;
  selectAxis: (axis: StudioAxisTab) => void;
  page: 'catalog' | 'about';
  viewport: 'mobile' | 'desktop';
  selectPage: (page: 'catalog' | 'about') => void;
  selectViewport: (viewport: 'mobile' | 'desktop') => void;
  preview: React.ReactNode;
  controls: (section: StudioSection) => React.ReactNode;
  applyTemplate: (id: string, config: StorefrontThemeConfig) => void;
  restore: (config: StorefrontThemeConfig) => void;
  randomize: () => void;
  reset: () => void;
  save: () => Promise<void>;
}

export interface SharedThemeStudioPanelProps {
  mobileEditor?: React.ComponentType<MobileStudioProps>;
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
  mobileEditor: MobileEditor,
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
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>(() =>
    formFactor === 'mobile' ? 'mobile' : 'desktop',
  );
  const [hoveredPreviewIdx, setHoveredPreviewIdx] = useState<number | null>(null);
  const [localSaving, setLocalSaving] = useState(false);
  const [lastInspiration, setLastInspiration] = useState<RandomThemeInspirationResult | null>(null);
  const [inspirationHistory, setInspirationHistory] = useState<StorefrontThemeConfig[]>([]);
  const [showAdvancedCardControls, setShowAdvancedCardControls] = useState<boolean>(() =>
    hasAdvancedCardCustomizations(persistedConfig),
  );
  const previewCardRef = useRef<HTMLDivElement | null>(null);
  const aboutLayoutSectionRef = useRef<HTMLDivElement | null>(null);
  const onConsumeFocusRequestRef = useRef(onConsumeFocusRequest);
  useLayoutEffect(() => {
    onConsumeFocusRequestRef.current = onConsumeFocusRequest;
  });

  const focusNonce = focusRequest?.nonce ?? null;
  const [prevFocusNonce, setPrevFocusNonce] = useState<number | null>(null);
  if (focusRequest && focusNonce !== prevFocusNonce) {
    setPrevFocusNonce(focusNonce);
    setActiveTab(focusRequest.tab);
    if (focusRequest.previewPage) {
      setPreviewPage(focusRequest.previewPage);
    }
  }

  const focusSection = focusRequest?.section;
  useEffect(() => {
    if (focusNonce === null) return;
    if (!MobileEditor && focusSection === 'about_layout') {
      const timer = window.setTimeout(() => {
        aboutLayoutSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        onConsumeFocusRequestRef.current?.();
      }, 110);
      return () => window.clearTimeout(timer);
    }
    onConsumeFocusRequestRef.current?.();
  }, [focusNonce, focusSection, MobileEditor]);

  const visibleTemplates = useMemo(
    () =>
      templateCategory === 'all'
        ? THEME_STUDIO_TEMPLATES
        : THEME_STUDIO_TEMPLATES.filter((t) => t.category === templateCategory),
    [templateCategory],
  );

  // Sync draft when persisted store settings change (e.g. switching store or initial hydration)
  const persistedKey = JSON.stringify(persistedConfig);
  const [prevPersistedKey, setPrevPersistedKey] = useState(persistedKey);
  if (prevPersistedKey !== persistedKey) {
    setPrevPersistedKey(persistedKey);
    setDraft(persistedConfig);
    if (hasAdvancedCardCustomizations(persistedConfig)) {
      setShowAdvancedCardControls(true);
    }
  }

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
  const [accentHexDraft, setAccentHexDraft] = useState<string>(() => (draft.accent_color || '').toUpperCase());
  const [prevAccentSyncKey, setPrevAccentSyncKey] = useState<string>(draft.accent_color);
  if (prevAccentSyncKey !== draft.accent_color) {
    setPrevAccentSyncKey(draft.accent_color);
    setAccentHexDraft((draft.accent_color || '').toUpperCase());
  }
  const hasIncompleteHexDraft = Boolean(accentHexDraft.trim()) && normalizeHexColorInput(accentHexDraft) === null;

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

  const previewAspect = resolveEffectiveCardAspectCss(draft.card_ratio, draft.card_custom_ratio);
  const previewRatioLabel = resolveCardRatioDisplayLabel(draft.card_ratio, draft.card_custom_ratio);
  const effectiveCardSize: CardSizeId = draft.card_size || 'standard';
  const effectiveCustomWidth = sanitizeCardCustomWidth(draft.card_custom_width);
  const effectiveCustomRatio = sanitizeCardCustomRatio(draft.card_custom_ratio);
  const effectiveMinWidthPx = resolveEffectiveCardMinWidthPx(effectiveCardSize, effectiveCustomWidth);
  const effectiveHeightFactor = resolveEffectiveCardHeightFactor(draft.card_ratio, effectiveCustomRatio);
  const effectiveOrientation: CardOrientationId = draft.card_orientation || 'vertical';
  const effectiveMobileCols: MobileColumnsId = draft.mobile_columns || '2';
  const effectiveImageFit: CardImageFitId = draft.card_image_fit || 'cover';
  const effectiveCardRadius: CardRadiusId = draft.card_radius || 'auto';
  const effectiveCardElevation: CardElevationId = draft.card_elevation || 'auto';
  const effectiveGridGap: GridGapId = draft.grid_gap || 'standard';
  const effectiveCardAlign: CardTextAlignId = draft.card_text_align || 'left';
  const effectiveCardMotion: CardMotionId = draft.card_motion || 'auto';
  const effectiveBadgeStyle: BadgeStyleId = draft.badge_style || 'auto';
  const effectiveCardCta: CardCTAStyleId = draft.card_cta_style || 'auto';
  const effectiveCoverRatio: CoverRatioId = draft.cover_ratio || 'standard';
  const hasAdvancedCardOverrides = hasAdvancedCardCustomizations(draft);

  const previewCoverHeight =
    effectiveCoverRatio === 'slim'
      ? '44px'
      : effectiveCoverRatio === 'tall'
        ? '102px'
        : '74px';

  const previewStatusBadgeStyle: React.CSSProperties =
    effectiveBadgeStyle === 'ink' || (effectiveBadgeStyle === 'auto' && draft.surface_style === 'sketch')
      ? {
          backgroundColor: palette.bgCard,
          color: palette.textPrimary,
          border: `1.5px solid ${palette.textPrimary}`,
          borderRadius: '5px',
          boxShadow: `2px 2px 0px ${palette.textPrimary}`,
          textTransform: 'uppercase',
          letterSpacing: '0.04em',
        }
      : effectiveBadgeStyle === 'stamp' || (effectiveBadgeStyle === 'auto' && draft.surface_style === 'risograph')
        ? {
            backgroundColor: palette.bgCard,
            color: previewPrimary,
            border: `1.5px solid ${previewPrimary}`,
            outline: `1px dashed ${previewPrimary}`,
            outlineOffset: '-2.5px',
            borderRadius: '3px',
            transform: 'rotate(-1.5deg)',
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
          }
        : effectiveBadgeStyle === 'minimal'
          ? {
              backgroundColor: palette.bgCard,
              color: palette.textPrimary,
              border: `1px solid ${palette.borderLight}`,
              borderRadius: '6px',
              boxShadow: '0 1px 4px rgba(0,0,0,0.12)',
            }
          : {
              backgroundColor: '#047857',
              color: '#ffffff',
              border: '1px solid rgba(255,255,255,0.22)',
              borderRadius: effectiveBadgeStyle === 'pill' ? '999px' : '5px',
            };

  const previewResolvedCardRadius =
    effectiveCardRadius === 'sharp'
      ? '4px'
      : effectiveCardRadius === 'soft'
        ? '10px'
        : effectiveCardRadius === 'rounded'
          ? '20px'
          : effectiveCardRadius === 'organic'
            ? '20px 12px 22px 13px / 13px 22px 12px 20px'
            : previewRadius;

  const previewResolvedCardShadow =
    effectiveCardElevation === 'flat'
      ? 'none'
      : effectiveCardElevation === 'soft'
        ? palette.isDark
          ? '0 12px 26px rgba(0,0,0,0.46)'
          : '0 12px 26px -8px rgba(15,23,42,0.16)'
        : effectiveCardElevation === 'offset'
          ? `4px 4px 0px ${previewPrimary}`
          : previewShadow;

  const previewGridGapCss =
    effectiveGridGap === 'tight' ? '0.4rem' : effectiveGridGap === 'airy' ? '0.95rem' : '0.65rem';

  const isHorizontalPreview = effectiveOrientation === 'horizontal';
  const isCenteredCardPreview = !isHorizontalPreview && effectiveCardAlign === 'center';
  const isMobilePreviewViewport = previewViewport === 'mobile';
  const isSimulatedPhoneFrame = isMobilePreviewViewport && !isMobile;

  const previewGridLayout = resolveStudioPreviewGridLayout(
    draft,
    isMobilePreviewViewport ? 'mobile' : 'desktop',
  );
  const previewGridColumnsCss = previewGridLayout.gridTemplateColumns;
  const previewColumns = previewGridLayout.columns;
  const isMicroPreview =
    previewGridLayout.miniatureTier === 'micro' ||
    (isSimulatedPhoneFrame && previewColumns >= 2);
  const isCompactPreview =
    previewGridLayout.miniatureTier === 'compact' ||
    (isSimulatedPhoneFrame && !isMicroPreview) ||
    (isMobile && previewColumns >= 2 && !isMicroPreview);
  const isUltraDensePreview = previewColumns >= 5 || (isHorizontalPreview && previewColumns >= 3);

  const [livePreviewProducts, setLivePreviewProducts] = useState<
    Array<{ tag: string; name: string; shortName: string; spec: string; price: string; shortPrice: string; imageUrl?: string }>
  >([]);

  useEffect(() => {
    const cleanSlug = (storeSlug || '').trim();
    if (!cleanSlug) {
      setLivePreviewProducts([]);
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    fetch(`/api/u/${encodeURIComponent(cleanSlug)}/products?limit=6&scope=preview`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled) return;
        const rows: any[] = Array.isArray(json?.data) ? json.data : Array.isArray(json?.products) ? json.products : [];
        if (rows.length === 0) {
          setLivePreviewProducts([]);
          return;
        }
        const mapped = rows.slice(0, 6).map((p: any) => {
          const name = String(p?.name || 'Produk Katalog').trim();
          const numPrice = Number(p?.price || 0);
          const priceStr = numPrice > 0 ? `Rp ${numPrice.toLocaleString('id-ID')}` : 'Hubungi Penjual';
          const shortPrice =
            numPrice >= 1_000_000
              ? `${(numPrice / 1_000_000).toFixed(numPrice % 1_000_000 === 0 ? 0 : 1)}jt`
              : numPrice >= 1_000
                ? `${Math.round(numPrice / 1_000)}rb`
                : numPrice > 0
                  ? `${numPrice}`
                  : 'Tanya';
          const catLabel = String(p?.category_name || p?.category?.name || p?.class_name || 'Tersedia').trim();
          const tag = p?.is_featured ? 'UNGGULAN' : p?.compare_at_price && Number(p.compare_at_price) > numPrice ? 'PROMO' : 'AKTIF';
          const img = String(p?.image_url || p?.gallery_images?.[0]?.image_url || '').trim();
          return {
            tag,
            name,
            shortName: name.length > 14 ? `${name.slice(0, 14)}...` : name,
            spec: catLabel,
            price: priceStr,
            shortPrice,
            imageUrl: img || undefined,
          };
        });
        setLivePreviewProducts(mapped);
      })
      .catch(() => {
        if (!cancelled) setLivePreviewProducts([]);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [storeSlug]);

  const PREVIEW_SAMPLE_CATALOG: Array<{ tag: string; name: string; shortName: string; spec: string; price: string; shortPrice: string; imageUrl?: string }> = [
    { tag: 'CONTOH • TERBARU', name: 'Contoh Produk Edisi Utama', shortName: 'Contoh 1', spec: 'Ilustrasi Preview • Kualitas Pilihan', price: 'Rp 185.000', shortPrice: '185rb' },
    { tag: 'CONTOH • UNGGULAN', name: 'Contoh Paket Signature', shortName: 'Contoh 2', spec: 'Ilustrasi Preview • Siap Kirim', price: 'Rp 320.000', shortPrice: '320rb' },
    { tag: 'CONTOH • POPULER', name: 'Contoh Edisi Artisan', shortName: 'Contoh 3', spec: 'Ilustrasi Preview • Tersedia', price: 'Rp 245.000', shortPrice: '245rb' },
    { tag: 'CONTOH • PILIHAN', name: 'Contoh Seri Klasik', shortName: 'Contoh 4', spec: 'Ilustrasi Preview • Dikemas Rapi', price: 'Rp 195.000', shortPrice: '195rb' },
    { tag: 'CONTOH • LIMITED', name: 'Contoh Karya Musim Ini', shortName: 'Contoh 5', spec: 'Ilustrasi Preview • Eksklusif', price: 'Rp 275.000', shortPrice: '275rb' },
  ];
  const isUsingSampleProducts = livePreviewProducts.length === 0;
  const previewSourceItems = isUsingSampleProducts ? PREVIEW_SAMPLE_CATALOG : livePreviewProducts;
  const previewSampleItems = previewSourceItems.slice(0, previewGridLayout.sampleCount);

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
    if (!MobileEditor) setInspirationHistory((prev) => [...prev.slice(-9), draft]);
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

  const renderPreviewChrome = () => (
    <>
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
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
          <div
            role="group"
            aria-label="Pilih ukuran layar pratinjau"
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
                { id: 'desktop', label: 'Desktop', Icon: Monitor },
                { id: 'mobile', label: 'HP', Icon: Smartphone },
              ] as const
            ).map(({ id, label, Icon }) => {
              const activeVp = previewViewport === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={activeVp}
                  data-preview-viewport-toggle={id}
                  onClick={() => setPreviewViewport(id)}
                  style={{
                    minHeight: isDesktop ? '26px' : '44px',
                    padding: isDesktop ? '0.18rem 0.52rem' : '0.3rem 0.72rem',
                    borderRadius: '999px',
                    border: 'none',
                    backgroundColor: activeVp ? 'var(--primary)' : 'transparent',
                    color: activeVp ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                    fontSize: '0.64rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.26rem',
                    transition: 'all 0.15s ease',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Icon size={11} />
                  <span>{label}</span>
                </button>
              );
            })}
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
                    minHeight: isDesktop ? '26px' : '44px',
                    padding: isDesktop ? '0.18rem 0.6rem' : '0.3rem 0.75rem',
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
      </div>

    </>
  );

  const renderCanvas = () => (
      <div
        data-studio-preview="true"
        data-preview-mode={previewPage}
        data-preview-viewport={isMobilePreviewViewport ? 'mobile' : 'desktop'}
        data-preview-canvas={draft.canvas_bg}
        data-preview-intensity={previewCanvasIntensity}
        data-preview-ornament={effectiveTopOrnament}
        style={{
          padding: isSimulatedPhoneFrame
            ? '0.85rem 0.9rem'
            : previewPage === 'about'
              ? 0
              : isMobile
                ? '0.85rem'
                : '1rem',
          ...(isSimulatedPhoneFrame
            ? {
                backgroundColor: 'var(--bg-deep)',
              }
            : previewPage === 'about'
              ? {}
              : buildCanvasPreviewStyle(draft.canvas_bg, palette, previewPrimary, previewCanvasIntensity)),
          color: palette.textPrimary,
          fontFamily: fontDef.bodyFamily,
          display: 'flex',
          flexDirection: 'column',
          gap: '0.72rem',
          transition: 'background-color 0.25s ease, color 0.25s ease',
        }}
      >
        {previewPage === 'catalog' && isSimulatedPhoneFrame && (
          <div
            data-preview-card-metrics="true"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.45rem',
              flexWrap: 'wrap',
              fontSize: '0.62rem',
              fontWeight: 700,
              color: 'var(--text-secondary)',
              padding: '0.28rem 0.55rem',
              borderRadius: '7px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-light)',
            }}
          >
            <span>
              Layar HP:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>
                {previewGridLayout.columnSummaryLabel}
              </strong>
              {' · '}Rasio <strong style={{ color: 'var(--text-primary)' }}>{previewRatioLabel}</strong>
            </span>
            <span>{previewGridLayout.viewportLabel}</span>
          </div>
        )}

        <div
          data-preview-phone-frame={isSimulatedPhoneFrame ? 'true' : 'false'}
          style={
            isSimulatedPhoneFrame
              ? {
                  width: '242px',
                  maxWidth: '100%',
                  marginInline: 'auto',
                  borderRadius: '26px',
                  border: '5px solid var(--border-hover, #cbd5e1)',
                  outline: '1px solid var(--border-light)',
                  boxShadow: '0 14px 32px rgba(15, 23, 42, 0.16)',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  backgroundColor: palette.bgDeep,
                  boxSizing: 'border-box' as const,
                }
              : {
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.8rem',
                }
          }
        >
          {isSimulatedPhoneFrame && (
            <div
              aria-hidden="true"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '7px 0 5px',
                backgroundColor: palette.bgDeep,
                borderBottom: `1px solid ${palette.borderLight}`,
              }}
            >
              <span
                style={{
                  width: '44px',
                  height: '4px',
                  borderRadius: '999px',
                  backgroundColor: palette.isDark ? 'rgba(255,255,255,0.24)' : 'rgba(15,23,42,0.18)',
                }}
              />
            </div>
          )}
          <div
            style={
              isSimulatedPhoneFrame
                ? {
                    padding: previewPage === 'about' ? 0 : '0.55rem',
                    ...(previewPage === 'about'
                      ? {}
                      : buildCanvasPreviewStyle(draft.canvas_bg, palette, previewPrimary, previewCanvasIntensity)),
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.5rem',
                    color: palette.textPrimary,
                    fontFamily: fontDef.bodyFamily,
                  }
                : {
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.8rem',
                  }
            }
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
            compact={isMobilePreviewViewport}
          />
        ) : (
          <>
        {/* Mini Hero Block (supports Overlap Cover when storeCoverUrl is set) */}
        <div
          data-studio-hero={draft.hero_layout}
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
            <div data-studio-cover=""
              style={{
                width: '100%',
                height: isSimulatedPhoneFrame
                  ? effectiveCoverRatio === 'slim'
                    ? '32px'
                    : effectiveCoverRatio === 'tall'
                      ? '70px'
                      : '50px'
                  : previewCoverHeight,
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
        <div data-studio-brand=""
          style={{
            padding: isSimulatedPhoneFrame
              ? draft.hero_layout === 'compact'
                ? '0.48rem 0.54rem'
                : '0.58rem 0.62rem'
              : draft.hero_layout === 'compact'
                ? '0.65rem 0.8rem'
                : draft.hero_layout === 'centered'
                  ? '1.05rem 0.9rem'
                  : '0.85rem 1rem',
            paddingTop: (storeCoverUrl || '').trim() ? (isSimulatedPhoneFrame ? '0.45rem' : '0.6rem') : undefined,
            display: 'flex',
            flexDirection: draft.hero_layout === 'centered' || isSimulatedPhoneFrame ? 'column' : 'row',
            alignItems:
              draft.hero_layout === 'centered'
                ? 'center'
                : isSimulatedPhoneFrame
                  ? 'stretch'
                  : 'center',
            justifyContent: draft.hero_layout === 'centered' ? 'center' : 'space-between',
            textAlign: draft.hero_layout === 'centered' ? 'center' : 'left',
            gap: isSimulatedPhoneFrame ? '0.42rem' : draft.hero_layout === 'centered' ? '0.5rem' : '0.7rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: draft.hero_layout === 'centered' ? 'column' : 'row',
              alignItems: 'center',
              gap: isSimulatedPhoneFrame ? '0.45rem' : '0.6rem',
              minWidth: 0,
              flex: draft.hero_layout === 'centered' || isSimulatedPhoneFrame ? undefined : 1,
            }}
          >
            <div data-studio-logo=""
              style={{
                width: isSimulatedPhoneFrame
                  ? draft.hero_layout === 'compact'
                    ? '26px'
                    : '32px'
                  : draft.hero_layout === 'compact'
                    ? '34px'
                    : '42px',
                height: isSimulatedPhoneFrame
                  ? draft.hero_layout === 'compact'
                    ? '26px'
                    : '32px'
                  : draft.hero_layout === 'compact'
                    ? '34px'
                    : '42px',
                marginTop: (storeCoverUrl || '').trim()
                  ? isSimulatedPhoneFrame
                    ? '-18px'
                    : draft.hero_layout === 'centered'
                      ? '-28px'
                      : '-22px'
                  : undefined,
                position: 'relative',
                zIndex: 2,
                borderRadius: resolveStoreLogoRadius(draft, isSimulatedPhoneFrame ? 'sm' : 'md'),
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
                fontSize: isSimulatedPhoneFrame ? '0.78rem' : '0.95rem',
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
                  fontSize: isSimulatedPhoneFrame
                    ? isSerifHeading
                      ? '0.9rem'
                      : '0.78rem'
                    : draft.hero_layout === 'compact'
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
                    fontSize: isSimulatedPhoneFrame ? '0.56rem' : '0.68rem',
                    color: palette.textSecondary,
                    marginTop: '0.16rem',
                    lineHeight: 1.32,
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
              width: isSimulatedPhoneFrame ? '100%' : undefined,
              padding: isSimulatedPhoneFrame ? '0.26rem 0.55rem' : '0.36rem 0.72rem',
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
              fontSize: isSimulatedPhoneFrame ? '0.6rem' : '0.68rem',
              fontWeight: 700,
              whiteSpace: 'nowrap',
              flexShrink: 0,
              boxSizing: 'border-box' as const,
            }}
          >
            Hubungi Penjual
          </div>
        </div>
        </div>

        {/* Live Card Scale & Ratio Metric Bar (for Desktop or native Mobile Admin; simulated phone renders it above the bezel) */}
        {!MobileEditor && !isSimulatedPhoneFrame && (
        <div
          data-preview-card-metrics="true"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.45rem',
            flexWrap: 'wrap',
            fontSize: '0.62rem',
            fontWeight: 700,
            color: palette.textSecondary,
            padding: '0.28rem 0.55rem',
            borderRadius: '7px',
            backgroundColor: palette.bgCard,
            border: `1px solid ${palette.borderLight}`,
          }}
        >
          <span>
            {isMobilePreviewViewport ? (
              <>
                Layar HP:{' '}
                <strong style={{ color: palette.textPrimary }}>
                  {previewGridLayout.columnSummaryLabel}
                </strong>
              </>
            ) : (
              <>
                Kartu:{' '}
                <strong style={{ color: palette.textPrimary }}>
                  {effectiveCustomWidth > 0
                    ? `${effectiveCustomWidth}px`
                    : CARD_SIZES.find((s) => s.id === effectiveCardSize)?.name || 'Sedang'}
                </strong>
                {' ('}
                <strong style={{ color: palette.textPrimary }}>{previewGridLayout.columnSummaryLabel}</strong>
                {')'}
              </>
            )}
            {' · '}Rasio <strong style={{ color: palette.textPrimary }}>{previewRatioLabel}</strong>
          </span>
          <span>{previewGridLayout.viewportLabel}</span>
        </div>
        )}

        {!MobileEditor && isUsingSampleProducts && (
          <div
            data-testid="theme-studio-sample-notice"
            style={{
              marginBottom: '0.45rem',
              padding: '0.32rem 0.62rem',
              borderRadius: '0.5rem',
              border: `1px dashed ${palette.isDark ? 'rgba(251, 191, 36, 0.35)' : 'rgba(217, 119, 6, 0.35)'}`,
              backgroundColor: palette.isDark ? 'rgba(245, 158, 11, 0.1)' : 'rgba(254, 243, 199, 0.65)',
              color: palette.isDark ? '#fde68a' : '#92400e',
              fontSize: isMicroPreview ? '0.58rem' : '0.67rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.4rem',
            }}
          >
            <span>Contoh Produk (Ilustrasi Preview — katalog belum memiliki item aktif)</span>
          </div>
        )}

        {/* Mini Product Cards Grid (Shows Width Scale + Ratio + Orientation + Fit + Radius + Elevation + Gap + Align + Motion live) */}
        <div
          data-preview-cards-grid="true"
          data-preview-columns={String(previewColumns)}
          data-preview-orientation={effectiveOrientation}
          data-preview-image-fit={effectiveImageFit}
          data-preview-viewport-frame={isSimulatedPhoneFrame ? 'phone' : 'full'}
          style={{
            display: 'grid',
            gridTemplateColumns: previewGridColumnsCss,
            gap: isMicroPreview
              ? effectiveGridGap === 'tight'
                ? '0.28rem'
                : effectiveGridGap === 'airy'
                  ? '0.58rem'
                  : '0.4rem'
              : isSimulatedPhoneFrame
                ? effectiveGridGap === 'tight'
                  ? '0.35rem'
                  : effectiveGridGap === 'airy'
                    ? '0.72rem'
                    : '0.52rem'
                : previewGridGapCss,
          }}
        >
          {previewSampleItems.map((item, idx) => {
            const isHovered = hoveredPreviewIdx === idx;
            const resolvedMotion =
              effectiveCardMotion === 'auto'
                ? draft.surface_style === 'crayon' || draft.surface_style === 'sketch'
                  ? 'playful'
                  : 'lift'
                : effectiveCardMotion;
            const cardHoverTransform = !isHovered
              ? 'none'
              : resolvedMotion === 'playful'
                ? `translateY(-4px) rotate(${idx % 2 === 0 ? '-1.1deg' : '1.1deg'})`
                : resolvedMotion === 'lift'
                  ? 'translateY(-3px)'
                  : 'none';
            const mediaHoverScale = isHovered && resolvedMotion === 'zoom' ? 'scale(1.12)' : 'scale(1)';
            const horizMediaWidth =
              previewColumns >= 3
                ? '36%'
                : previewColumns === 2
                  ? effectiveCardSize === 'large'
                    ? '40%'
                    : '35%'
                  : effectiveCardSize === 'large'
                    ? '38%'
                    : '34%';

            return (
            <div
              key={idx}
              onMouseEnter={() => setHoveredPreviewIdx(idx)}
              onMouseLeave={() => setHoveredPreviewIdx((prev) => (prev === idx ? null : prev))}
              style={{
                backgroundColor: previewCardBg,
                border: previewCardBorder,
                borderRadius: previewResolvedCardRadius,
                boxShadow:
                  effectiveCardElevation === 'auto' && draft.surface_style === 'crayon'
                    ? `4px 4px 0px ${idx % 2 === 0 ? '#e0314b' : '#2563eb'}`
                    : previewResolvedCardShadow,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: isHorizontalPreview ? 'row' : 'column',
                alignItems: isHorizontalPreview ? 'stretch' : undefined,
                minWidth: 0,
                transform: cardHoverTransform,
                transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s ease',
              }}
            >
              <div data-studio-media=""
                style={{
                  width: isHorizontalPreview
                    ? horizMediaWidth
                    : effectiveImageFit === 'framed'
                      ? isMicroPreview
                        ? 'calc(100% - 0.36rem)'
                        : 'calc(100% - 0.7rem)'
                      : '100%',
                  minWidth: isHorizontalPreview && previewColumns === 1 && !isSimulatedPhoneFrame ? '82px' : undefined,
                  maxWidth: isHorizontalPreview
                    ? isSimulatedPhoneFrame
                      ? '76px'
                      : previewColumns === 1
                        ? '122px'
                        : previewColumns === 2
                          ? '78px'
                          : '48px'
                    : undefined,
                  aspectRatio: isHorizontalPreview
                    ? `1 / ${Math.max(0.75, Math.min(1.25, effectiveHeightFactor))}`
                    : previewAspect,
                  margin:
                    effectiveImageFit === 'framed'
                      ? isHorizontalPreview
                        ? isMicroPreview
                          ? '0.18rem 0 0.18rem 0.18rem'
                          : '0.28rem 0 0.28rem 0.28rem'
                        : isMicroPreview
                          ? '0.18rem 0.18rem 0'
                          : '0.35rem 0.35rem 0'
                      : undefined,
                  borderRadius: effectiveImageFit === 'framed' ? (isMicroPreview ? '4px' : '7px') : undefined,
                  border: effectiveImageFit === 'framed' ? `1px solid ${palette.borderLight}` : undefined,
                  background:
                    effectiveImageFit === 'contain'
                      ? palette.bgDeep
                      : `linear-gradient(145deg, ${palette.bgCardHover} 0%, ${palette.bgDeep} 100%)`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                  flexShrink: 0,
                  overflow: 'hidden',
                }}
              >
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    loading="lazy"
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: effectiveImageFit === 'contain' ? 'contain' : 'cover',
                      transform: mediaHoverScale,
                      transition: 'transform 0.24s cubic-bezier(0.16, 1, 0.3, 1)',
                      display: 'block',
                    }}
                  />
                ) : MobileEditor ? (
                  idx % 2 === 0
                    ? <ShoppingBag size={34} strokeWidth={1.5} color={previewPrimary} aria-hidden="true" />
                    : <Package size={34} strokeWidth={1.5} color={previewPrimary} aria-hidden="true" />
                ) : (
                  <div
                    style={{
                      width: effectiveImageFit === 'contain' ? '56%' : '44%',
                      aspectRatio: '1 / 1',
                      maxHeight: effectiveImageFit === 'contain' ? '64%' : '54%',
                      borderRadius:
                        effectiveCardRadius === 'sharp' || draft.surface_style === 'sharp'
                          ? '3px'
                          : effectiveImageFit === 'contain'
                            ? '8px'
                            : '999px',
                      border: `1px solid ${previewPrimary}`,
                      opacity: effectiveImageFit === 'contain' ? 0.65 : 0.45,
                      backgroundColor: previewGlow,
                      transform: mediaHoverScale,
                      transition: 'transform 0.24s cubic-bezier(0.16, 1, 0.3, 1)',
                    }}
                  />
                )}
                <span
                  style={{
                    position: 'absolute',
                    top: isMicroPreview ? '4px' : isCompactPreview ? '5px' : '7px',
                    left: isMicroPreview ? '4px' : isCompactPreview ? '5px' : '7px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: isUltraDensePreview ? '0px' : '3px',
                    fontSize: isMicroPreview ? '0.38rem' : isCompactPreview ? '0.44rem' : '0.48rem',
                    fontWeight: 800,
                    padding: isUltraDensePreview ? '2px' : isMicroPreview ? '1px 3px' : '1.5px 5px',
                    lineHeight: 1.15,
                    ...previewStatusBadgeStyle,
                  }}
                >
                  <span
                    style={{
                      width: isMicroPreview ? '3.5px' : '4px',
                      height: isMicroPreview ? '3.5px' : '4px',
                      borderRadius: '999px',
                      backgroundColor:
                        effectiveBadgeStyle === 'ink' ||
                        effectiveBadgeStyle === 'stamp' ||
                        effectiveBadgeStyle === 'minimal' ||
                        (effectiveBadgeStyle === 'auto' &&
                          (draft.surface_style === 'sketch' || draft.surface_style === 'risograph'))
                          ? previewPrimary
                          : '#ffffff',
                    }}
                  />
                  {!isUltraDensePreview && <span>Ready</span>}
                </span>
                {!isUltraDensePreview && (
                  <span
                    style={{
                      position: 'absolute',
                      bottom: isMicroPreview ? '4px' : '6px',
                      right: isMicroPreview ? '4px' : '6px',
                      fontSize: isMicroPreview ? '0.42rem' : isCompactPreview ? '0.46rem' : '0.52rem',
                      fontWeight: 700,
                      color: palette.textSecondary,
                      backgroundColor: palette.bgCard,
                      border: `1px solid ${palette.borderLight}`,
                      padding: isMicroPreview ? '0.5px 3px' : '1px 4px',
                      borderRadius: '4px',
                    }}
                  >
                    {previewRatioLabel}
                  </span>
                )}
              </div>
              <div data-studio-caption=""
                style={{
                  padding: isMicroPreview
                    ? isHorizontalPreview
                      ? '0.26rem 0.3rem'
                      : '0.28rem 0.32rem'
                    : isCompactPreview
                      ? '0.42rem 0.46rem'
                      : '0.6rem 0.65rem',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: isHorizontalPreview ? 'space-between' : undefined,
                  alignItems: isCenteredCardPreview ? 'center' : undefined,
                  textAlign: isCenteredCardPreview ? 'center' : 'left',
                  gap: isMicroPreview ? '0.14rem' : '0.24rem',
                  minWidth: 0,
                  flex: 1,
                }}
              >
                {!isUltraDensePreview && (
                  <span
                    style={{
                      alignSelf: isCenteredCardPreview ? 'center' : 'flex-start',
                      fontSize: isMicroPreview ? '0.42rem' : isCompactPreview ? '0.48rem' : '0.54rem',
                      fontWeight: 700,
                      letterSpacing:
                        draft.surface_style === 'hairline' || draft.surface_style === 'sharp' || draft.surface_style === 'risograph'
                          ? '0.06em'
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
                      padding: isMicroPreview ? '0.06rem 0.24rem' : '0.1rem 0.36rem',
                      maxWidth: '100%',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.tag}
                  </span>
                )}
                <div data-studio-product=""
                  style={{
                    fontFamily: fontDef.headingFamily,
                    fontSize: isMicroPreview
                      ? '0.54rem'
                      : isCompactPreview
                        ? '0.64rem'
                        : isSerifHeading
                          ? '0.88rem'
                          : '0.76rem',
                    fontWeight: isSerifHeading ? 600 : 700,
                    lineHeight: 1.2,
                    color: palette.textPrimary,
                    ...(isMicroPreview
                      ? {
                          whiteSpace: 'nowrap' as const,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          maxWidth: '100%',
                        }
                      : isCompactPreview
                        ? {
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical' as const,
                            overflow: 'hidden',
                          }
                        : {}),
                  }}
                >
                  {isMicroPreview ? item.shortName : item.name}
                </div>
                {draft.card_density !== 'clean' && !isMicroPreview && (
                  <div data-studio-spec=""
                    style={{
                      fontSize: isCompactPreview ? '0.52rem' : '0.6rem',
                      color: palette.textSecondary,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      maxWidth: '100%',
                    }}
                  >
                    {item.spec}
                  </div>
                )}
                <div
                  style={{
                    marginTop: isMicroPreview ? '0.1rem' : '0.2rem',
                    paddingTop:
                      draft.card_density === 'clean'
                        ? '0.06rem'
                        : isMicroPreview
                          ? '0.16rem'
                          : '0.32rem',
                    borderTop: draft.card_density === 'clean' ? 'none' : `1px solid ${palette.borderLight}`,
                    display: 'flex',
                    flexDirection:
                      effectiveCardCta === 'full' || isCenteredCardPreview ? 'column' : 'row',
                    alignItems:
                      effectiveCardCta === 'full'
                        ? isCenteredCardPreview
                          ? 'center'
                          : 'stretch'
                        : 'center',
                    justifyContent: isCenteredCardPreview ? 'center' : 'space-between',
                    gap: isMicroPreview ? '0.16rem' : '0.3rem',
                    width: '100%',
                  }}
                >
                  <div style={{ textAlign: isCenteredCardPreview ? 'center' : 'left', minWidth: 0 }}>
                    {draft.card_density === 'detailed' && !isMicroPreview && (
                      <div style={{ fontSize: '0.5rem', color: palette.textSecondary, textTransform: 'uppercase' }}>
                        Harga
                      </div>
                    )}
                    <div
                      style={{
                        fontSize: isMicroPreview ? '0.52rem' : isCompactPreview ? '0.63rem' : '0.76rem',
                        fontWeight: 700,
                        color: previewPrimary,
                        fontVariantNumeric: 'tabular-nums',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {isUltraDensePreview ? item.shortPrice : item.price}
                    </div>
                  </div>
                  {effectiveCardCta !== 'hidden' && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.18rem',
                        width:
                          effectiveCardCta === 'full'
                            ? '100%'
                            : effectiveCardCta === 'icon' || isMicroPreview || isCompactPreview
                              ? isMicroPreview
                                ? '16px'
                                : '20px'
                              : undefined,
                        height:
                          effectiveCardCta === 'icon' || (effectiveCardCta !== 'full' && (isMicroPreview || isCompactPreview))
                            ? isMicroPreview
                              ? '16px'
                              : '20px'
                            : undefined,
                        fontSize: isMicroPreview ? '0.46rem' : '0.58rem',
                        fontWeight: 700,
                        color: previewPrimary,
                        backgroundColor: effectiveCardCta === 'full' ? previewGlow : 'transparent',
                        border: `1px solid ${palette.borderLight}`,
                        borderRadius:
                          effectiveCardCta === 'icon' || (effectiveCardCta !== 'full' && (isMicroPreview || isCompactPreview))
                            ? '999px'
                            : previewBtnRadius,
                        padding:
                          effectiveCardCta === 'icon' || (effectiveCardCta !== 'full' && (isMicroPreview || isCompactPreview))
                            ? 0
                            : effectiveCardCta === 'full'
                              ? isMicroPreview
                                ? '0.12rem 0.25rem'
                                : '0.2rem 0.45rem'
                              : '0.14rem 0.4rem',
                        flexShrink: 0,
                      }}
                    >
                      {effectiveCardCta === 'icon' || (effectiveCardCta !== 'full' && (isMicroPreview || isCompactPreview)) ? (
                        <ArrowRight size={isMicroPreview ? 8 : 9} />
                      ) : (
                        <>
                          <span>Detail</span>
                          <ArrowRight size={isMicroPreview ? 8 : 10} />
                        </>
                      )}
                    </span>
                  )}
                </div>
              </div>
            </div>
            );
          })}
        </div>
          </>
        )}
          </div>
          {isSimulatedPhoneFrame && (
            <div
              aria-hidden="true"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '5px 0 7px',
                backgroundColor: palette.bgDeep,
                borderTop: `1px solid ${palette.borderLight}`,
              }}
            >
              <span
                style={{
                  width: '56px',
                  height: '3.5px',
                  borderRadius: '999px',
                  backgroundColor: palette.isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.16)',
                }}
              />
            </div>
          )}
        </div>

        {/* Active Configuration Pill Summary */}
        {!MobileEditor && <div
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
              ? [
                  effectiveCustomWidth > 0
                    ? `Lebar ${effectiveCustomWidth}px`
                    : CARD_SIZES.find((s) => s.id === effectiveCardSize)?.name || 'Sedang',
                  previewRatioLabel,
                  ...(isHorizontalPreview ? ['Horizontal'] : []),
                ]
              : []),
          ].map((chip, idx) => (
            <span
              key={idx}
              style={{
                fontSize: '0.62rem',
                fontWeight: 600,
                padding: '0.16rem 0.45rem',
                borderRadius: '999px',
                backgroundColor: isSimulatedPhoneFrame ? 'var(--bg-card)' : palette.bgCard,
                border: isSimulatedPhoneFrame ? '1px solid var(--border-light)' : `1px solid ${palette.borderLight}`,
                color: isSimulatedPhoneFrame ? 'var(--text-secondary)' : palette.textSecondary,
              }}
            >
              {chip}
            </span>
          ))}
        </div>}
      </div>
  );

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
      {renderPreviewChrome()}
      {renderCanvas()}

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
            minHeight: isDesktop ? '40px' : '44px',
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
            minHeight: isDesktop ? '42px' : '44px',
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

  const renderStudioHeader = () => (
    <>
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
                  minHeight: isDesktop ? '32px' : '44px',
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

    </>
  );

  const renderAxisPicker = () => (
    <>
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
                    minHeight: isDesktop ? '42px' : '44px',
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
                  const tplLayoutHighlight =
                    tpl.config.card_orientation === 'horizontal'
                      ? 'Horizontal'
                      : tpl.config.card_size && tpl.config.card_size !== 'standard'
                        ? CARD_SIZES.find((s) => s.id === tpl.config.card_size)?.name || ''
                        : tpl.config.card_image_fit === 'framed'
                          ? 'Bingkai'
                          : tpl.config.card_image_fit === 'contain'
                            ? 'Foto Utuh'
                            : tpl.config.card_text_align === 'center'
                              ? 'Rata Tengah'
                              : '';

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
                        {tplLayoutHighlight && (
                          <>
                            <span aria-hidden="true">/</span>
                            <span style={{ color: tplAccent, fontWeight: 700 }}>{tplLayoutHighlight}</span>
                          </>
                        )}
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

    </>
  );

  const renderControls = (section?: StudioSection) => (
    <>
          {/* TAB 2: COLOR PALETTE + CUSTOM ACCENT WITH AUTO-WCAG AA GUARD */}
          {activeTab === 'color' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {(!section || section === 'palette') && (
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
                            {!MobileEditor && <div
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
                            </div>}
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
              )}

              {/* Custom Accent Color with Live WCAG AA Guard */}
              {(!section || section === 'accent') && (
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

                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      flexWrap: 'wrap',
                    }}
                  >
                    <label
                      style={{
                        minHeight: isMobile ? '44px' : '36px',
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
                      <span>Warna Kustom</span>
                    </label>
                    <input
                      type="text"
                      aria-label="Kode hex warna aksen"
                      placeholder={palette.primary.toUpperCase()}
                      maxLength={7}
                      spellCheck={false}
                      autoCapitalize="characters"
                      value={accentHexDraft}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^#0-9a-fA-F]/g, '').slice(0, 7).toUpperCase();
                        setAccentHexDraft(raw);
                        if (!raw.trim()) {
                          updateAxis('accent_color', '');
                          return;
                        }
                        if (/^#?[0-9A-F]{6}$/.test(raw)) {
                          const normalized = normalizeHexColorInput(raw);
                          if (normalized) updateAxis('accent_color', normalized);
                        }
                      }}
                      onBlur={() => {
                        if (!accentHexDraft.trim()) {
                          updateAxis('accent_color', '');
                          return;
                        }
                        const normalized = normalizeHexColorInput(accentHexDraft);
                        if (normalized) {
                          updateAxis('accent_color', normalized);
                          setAccentHexDraft(normalized.toUpperCase());
                        } else {
                          setAccentHexDraft((draft.accent_color || '').toUpperCase());
                        }
                      }}
                      style={{
                        minHeight: isMobile ? '44px' : '36px',
                        width: '104px',
                        padding: '0.2rem 0.65rem',
                        borderRadius: '999px',
                        border: hasIncompleteHexDraft ? '1px solid #f59e0b' : '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-deep)',
                        color: 'var(--text-primary)',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                        outline: 'none',
                      }}
                    />
                  </div>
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
              )}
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
                        {MobileEditor ? displayTitle : `Aa — ${fp.name}`}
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
                      {MobileEditor && `${fp.name} · `}{fp.headingLabel} + {fp.bodyLabel}
                    </div>
                    {!MobileEditor && <p style={{ margin: 0, fontSize: '0.73rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                      {fp.tagline}
                    </p>}
                  </button>
                );
              })}
            </div>
          )}

          {/* TAB 4: SURFACE & COMPONENT CRAFT + CURATED PAGE CANVAS */}
          {activeTab === 'surface' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
              {(!section || section === 'surface') && (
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
              )}

              {/* 1B. Variasi Ornamen Puncak Hero & Poster */}
              {(!section || section === 'ornament') && (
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
              )}

              {(!section || section === 'canvas') && (<>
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
              </>)}

              {/* Detail Item Reading Surface Selector */}
              {(!section || section === 'detail') && (
              <div
                style={{
                  marginTop: '0.9rem',
                  padding: '0.85rem 0.95rem',
                  borderRadius: '11px',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-card-hover)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.6rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    Latar Panel Detail Item
                  </span>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                    Keterbacaan teks di atas motif latar
                  </span>
                </div>
                <div
                  role="radiogroup"
                  aria-label="Pilih gaya latar halaman detail item"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                    gap: '0.5rem',
                  }}
                >
                  {DETAIL_SURFACE_PRESETS.map((opt) => {
                    const currentDetailSurface: DetailSurfaceId = draft.detail_surface || 'auto';
                    const active = currentDetailSurface === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-detail-surface-option={opt.id}
                        onClick={() => updateAxis('detail_surface', opt.id)}
                        style={{
                          minHeight: '44px',
                          padding: '0.55rem 0.65rem',
                          borderRadius: '9px',
                          border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: active ? 'var(--primary-glow)' : 'var(--bg-card)',
                          color: active ? 'var(--primary-strong, var(--primary))' : 'var(--text-primary)',
                          fontSize: '0.76rem',
                          fontWeight: active ? 800 : 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.35rem',
                          transition: 'all 0.16s ease',
                        }}
                      >
                        {active && <Check size={14} />}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
                <p style={{ margin: 0, fontSize: '0.7rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                  {(DETAIL_SURFACE_PRESETS.find((o) => o.id === (draft.detail_surface || 'auto')) || DETAIL_SURFACE_PRESETS[0]).desc}
                </p>
              </div>
              )}
            </div>
          )}

          {/* TAB 5: LAYOUT (HERO STYLE + CARD RATIO + CARD DENSITY) */}
          {activeTab === 'layout' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
              {/* 5A. Hero Layout */}
              {(!section || section === 'header') && (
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
              )}

              {/* 5B. Card Width Scale, Orientation & Mobile Columns (Layer 1 — Quick Presets) */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {(!section || section === 'desktop') && (<>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    <Maximize2 size={15} style={{ color: 'var(--primary)' }} />
                    <span>Ukuran &amp; Orientasi Kartu Katalog</span>
                  </div>
                  <span style={{ fontSize: '0.69rem', color: 'var(--text-secondary)' }}>
                    Terpisah dari template — bebas dipadukan
                  </span>
                </div>

                <div
                  role="radiogroup"
                  aria-label="Pilih skala ukuran lebar kartu katalog"
                  style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, minmax(0, 1fr))' : 'repeat(4, minmax(0, 1fr))', gap: '0.55rem' }}
                >
                  {CARD_SIZES.map((cs) => {
                    const active = effectiveCustomWidth === 0 && effectiveCardSize === cs.id;
                    return (
                      <button
                        key={cs.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-card-size-option={cs.id}
                        onClick={() => {
                          setPreviewPage('catalog');
                          setPreviewViewport('desktop');
                          setLastInspiration(null);
                          setDraft((prev) => ({
                            ...prev,
                            card_size: cs.id,
                            card_custom_width: 0,
                            template_id: '',
                          }));
                        }}
                        style={{
                          minHeight: '44px',
                          textAlign: 'left',
                          padding: '0.7rem 0.78rem',
                          borderRadius: '10px',
                          border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-card)',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.3rem',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.3rem', width: '100%' }}>
                          <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)' }}>{cs.name}</span>
                          {active && <Check size={13} style={{ color: 'var(--primary)', flexShrink: 0 }} />}
                        </div>
                        <span
                          style={{
                            alignSelf: 'flex-start',
                            fontSize: '0.63rem',
                            fontWeight: 700,
                            padding: '0.08rem 0.38rem',
                            borderRadius: '5px',
                            backgroundColor: active ? 'var(--primary)' : 'var(--bg-deep)',
                            color: active ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                          }}
                        >
                          {isHorizontalPreview ? cs.horizontalBadge : cs.badge}
                        </span>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', lineHeight: 1.38 }}>{cs.desc}</span>
                      </button>
                    );
                  })}
                </div>
                </>)}
                {isMobile && !MobileEditor && (
                  <p
                    data-testid="desktop-card-size-scope-hint"
                    style={{
                      margin: '-0.25rem 0 0',
                      fontSize: '0.67rem',
                      color: 'var(--text-secondary)',
                      lineHeight: 1.4,
                    }}
                  >
                    Ukuran kartu di atas mengatur jumlah kolom di Desktop &amp; Tablet. Untuk layar HP, atur lewat opsi Kolom di Layar HP di bawah.
                  </p>
                )}

                {/* Orientation + Mobile Column Quick Switchers */}
                {(!section || section === 'phone') && (
                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))', gap: '0.65rem' }}>
                  <div
                    style={{
                      padding: '0.72rem 0.85rem',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.45rem',
                    }}
                  >
                    <div style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      Orientasi Kartu
                    </div>
                    <div role="radiogroup" aria-label="Pilih orientasi kartu" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.45rem' }}>
                      {CARD_ORIENTATIONS.map((ori) => {
                        const active = effectiveOrientation === ori.id;
                        return (
                          <button
                            key={ori.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            data-card-orientation-option={ori.id}
                            onClick={() => {
                              setPreviewPage('catalog');
                              updateAxis('card_orientation', ori.id);
                            }}
                            style={{
                              minHeight: '42px',
                              padding: '0.45rem 0.6rem',
                              borderRadius: '8px',
                              border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                              backgroundColor: active ? 'var(--primary-glow)' : 'var(--bg-card)',
                              color: active ? 'var(--primary)' : 'var(--text-primary)',
                              fontSize: '0.74rem',
                              fontWeight: active ? 800 : 700,
                              cursor: 'pointer',
                            }}
                          >
                            {ori.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div
                    style={{
                      order: MobileEditor ? -1 : undefined,
                      padding: '0.72rem 0.85rem',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.45rem',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem', fontSize: '0.74rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                        <Smartphone size={13} style={{ color: 'var(--primary)' }} />
                        <span>Kolom di Layar HP</span>
                      </span>
                      {isHorizontalPreview ? (
                        <span style={{ fontSize: '0.64rem', color: 'var(--text-secondary)' }}>1 kolom di Horizontal</span>
                      ) : !isMobile ? (
                        <span style={{ fontSize: '0.63rem', fontWeight: 700, color: 'var(--primary)' }}>Khusus HP</span>
                      ) : null}
                    </div>
                    <div role="radiogroup" aria-label="Pilih jumlah kolom katalog di layar HP" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.45rem' }}>
                      {MOBILE_COLUMN_PRESETS.map((mc) => {
                        const active = effectiveMobileCols === mc.id;
                        return (
                          <button
                            key={mc.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            data-mobile-columns-option={mc.id}
                            disabled={isHorizontalPreview}
                            onClick={() => {
                              setPreviewPage('catalog');
                              setPreviewViewport('mobile');
                              updateAxis('mobile_columns', mc.id);
                            }}
                            style={{
                              minHeight: '42px',
                              padding: '0.45rem 0.6rem',
                              borderRadius: '8px',
                              border: active && !isHorizontalPreview ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                              backgroundColor: active && !isHorizontalPreview ? 'var(--primary-glow)' : 'var(--bg-card)',
                              color: active && !isHorizontalPreview ? 'var(--primary)' : 'var(--text-primary)',
                              fontSize: '0.74rem',
                              fontWeight: active ? 800 : 700,
                              cursor: isHorizontalPreview ? 'not-allowed' : 'pointer',
                              opacity: isHorizontalPreview ? 0.55 : 1,
                            }}
                          >
                            {mc.label}
                          </button>
                        );
                      })}
                    </div>
                    {!isMobile && (
                      <p
                        data-testid="mobile-columns-scope-hint"
                        style={{
                          margin: 0,
                          fontSize: '0.67rem',
                          color: 'var(--text-secondary)',
                          lineHeight: 1.4,
                        }}
                      >
                        {isHorizontalPreview
                          ? 'Mode Horizontal otomatis tampil 1 kolom di layar HP.'
                          : 'Hanya mengatur tampilan HP (<768px). Di Desktop & Tablet jumlah kolom mengikuti Ukuran Kartu.'}
                      </p>
                    )}
                  </div>
                </div>
                )}
              </div>

              {/* 5C. Card Photo Ratio (5 Presets: Short -> Tall) */}
              {(!section || section === 'ratio') && (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.55rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    <Square size={15} style={{ color: 'var(--primary)' }} />
                    <span>Panjang &amp; Proporsi Foto Kartu</span>
                  </div>
                  <span style={{ fontSize: '0.69rem', color: 'var(--text-secondary)' }}>
                    Pendek (16:9) hingga panjang (2:3)
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, minmax(0, 1fr))' : 'repeat(5, minmax(0, 1fr))', gap: '0.5rem' }}>
                  {CARD_RATIOS.map((cr) => {
                    const active = effectiveCustomRatio === 0 && draft.card_ratio === cr.id;
                    const boxW = cr.heightFactor <= 0.8 ? 22 : cr.heightFactor >= 1.4 ? 14 : cr.heightFactor >= 1.2 ? 16 : 18;
                    const boxH = Math.round(boxW * cr.heightFactor);
                    return (
                      <button
                        key={cr.id}
                        type="button"
                        data-card-ratio-option={cr.id}
                        onClick={() => {
                          setPreviewPage('catalog');
                          setLastInspiration(null);
                          setDraft((prev) => ({
                            ...prev,
                            card_ratio: cr.id as CardRatioId,
                            card_custom_ratio: 0,
                            template_id: '',
                          }));
                        }}
                        style={{
                          minHeight: '44px',
                          textAlign: 'left',
                          padding: '0.68rem 0.72rem',
                          borderRadius: '10px',
                          border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-card)',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: '0.4rem',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.35rem', width: '100%' }}>
                          <span
                            aria-hidden="true"
                            style={{
                              width: `${boxW}px`,
                              height: `${boxH}px`,
                              borderRadius: '3px',
                              border: `1.8px solid ${active ? 'var(--primary)' : 'var(--text-secondary)'}`,
                              backgroundColor: active ? 'var(--primary-glow)' : 'var(--bg-deep)',
                              display: 'inline-block',
                              flexShrink: 0,
                            }}
                          />
                          <span
                            style={{
                              fontSize: '0.63rem',
                              fontWeight: 700,
                              padding: '0.1rem 0.36rem',
                              borderRadius: '5px',
                              backgroundColor: active ? 'var(--primary)' : 'var(--bg-deep)',
                              color: active ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {cr.ratioLabel}
                          </span>
                        </div>
                        <span style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.2 }}>{cr.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              )}

              {/* 5D. Card Metadata Density */}
              {(!section || section === 'density') && (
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
              )}

              {/* 5E. Layer 2 — Collapsible Precision & Creative Card Experimentation Panel */}
              {(!section || section === 'advanced') && (
              <div
                style={{
                  borderRadius: '12px',
                  border: hasAdvancedCardOverrides ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-deep)',
                  overflow: 'hidden',
                }}
              >
                <button
                  type="button"
                  aria-expanded={showAdvancedCardControls}
                  data-testid="studio-advanced-card-toggle"
                  onClick={() => setShowAdvancedCardControls((prev) => !prev)}
                  style={{
                    width: '100%',
                    minHeight: '52px',
                    padding: '0.8rem 0.95rem',
                    border: 'none',
                    backgroundColor: 'transparent',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.6rem',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', minWidth: 0 }}>
                    <SlidersHorizontal size={16} style={{ color: 'var(--primary)', flexShrink: 0, marginTop: '2px' }} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                          Kustom Presisi &amp; Eksperimen Kartu
                        </span>
                        {hasAdvancedCardOverrides && (
                          <span
                            style={{
                              fontSize: '0.62rem',
                              fontWeight: 700,
                              padding: '0.1rem 0.45rem',
                              borderRadius: '999px',
                              backgroundColor: 'var(--primary)',
                              color: 'var(--on-primary, #ffffff)',
                            }}
                          >
                            Kustom Aktif
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '0.15rem', lineHeight: 1.4 }}>
                        Atur slider lebar &amp; panjang, framing foto, sudut, bayangan, jarak, hover, badge, tombol CTA, dan sampul.
                      </div>
                    </div>
                  </div>
                  {showAdvancedCardControls ? (
                    <ChevronUp size={17} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                  ) : (
                    <ChevronDown size={17} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                  )}
                </button>

                {showAdvancedCardControls && (
                  <div
                    data-testid="studio-advanced-card-panel"
                    style={{
                      padding: '0.9rem 0.95rem 1rem',
                      borderTop: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-card)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1rem',
                    }}
                  >
                    {/* Slider 1: Precision Target Width */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <label
                          htmlFor="studio-card-width-slider"
                          style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)' }}
                        >
                          Lebar Kartu Presisi (Desktop &amp; Tablet)
                        </label>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                          <span
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 800,
                              padding: '0.14rem 0.48rem',
                              borderRadius: '6px',
                              backgroundColor: effectiveCustomWidth > 0 ? 'var(--primary)' : 'var(--bg-deep)',
                              color: effectiveCustomWidth > 0 ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {effectiveCustomWidth > 0 ? `${effectiveCustomWidth}px (Kustom)` : `${effectiveMinWidthPx}px (Preset)`}
                          </span>
                          {effectiveCustomWidth > 0 && (
                            <button
                              type="button"
                              onClick={() => updateAxis('card_custom_width', 0)}
                              style={{
                                minHeight: '28px',
                                padding: '0.12rem 0.5rem',
                                borderRadius: '6px',
                                border: '1px solid var(--border-light)',
                                backgroundColor: 'var(--bg-deep)',
                                color: 'var(--text-primary)',
                                fontSize: '0.66rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              Ikuti Preset
                            </button>
                          )}
                        </div>
                      </div>
                      <input
                        id="studio-card-width-slider"
                        data-testid="studio-card-width-slider"
                        type="range"
                        min={CARD_CUSTOM_WIDTH_MIN}
                        max={CARD_CUSTOM_WIDTH_MAX}
                        step={5}
                        value={effectiveMinWidthPx}
                        aria-valuetext={`${effectiveMinWidthPx} piksel`}
                        onChange={(e) => {
                          setPreviewPage('catalog');
                          setPreviewViewport('desktop');
                          updateAxis('card_custom_width', Number(e.target.value));
                        }}
                        style={{
                          width: '100%',
                          height: '32px',
                          accentColor: 'var(--primary)',
                          cursor: 'pointer',
                        }}
                      />
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.66rem', color: 'var(--text-secondary)' }}>
                        <span>Ramping ({CARD_CUSTOM_WIDTH_MIN}px)</span>
                        <span>Standar (280px)</span>
                        <span>Lebar ({CARD_CUSTOM_WIDTH_MAX}px)</span>
                      </div>
                    </div>

                    {/* Slider 2: Precision Height / Aspect Ratio */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <label
                          htmlFor="studio-card-ratio-slider"
                          style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)' }}
                        >
                          Panjang / Tinggi Foto Kartu Presisi
                        </label>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                          <span
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 800,
                              padding: '0.14rem 0.48rem',
                              borderRadius: '6px',
                              backgroundColor: effectiveCustomRatio > 0 ? 'var(--primary)' : 'var(--bg-deep)',
                              color: effectiveCustomRatio > 0 ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {effectiveCustomRatio > 0 ? `1 : ${effectiveCustomRatio.toFixed(2)} (Kustom)` : `${previewRatioLabel} (Preset)`}
                          </span>
                          {effectiveCustomRatio > 0 && (
                            <button
                              type="button"
                              onClick={() => updateAxis('card_custom_ratio', 0)}
                              style={{
                                minHeight: '28px',
                                padding: '0.12rem 0.5rem',
                                borderRadius: '6px',
                                border: '1px solid var(--border-light)',
                                backgroundColor: 'var(--bg-deep)',
                                color: 'var(--text-primary)',
                                fontSize: '0.66rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              Ikuti Preset
                            </button>
                          )}
                        </div>
                      </div>
                      <input
                        id="studio-card-ratio-slider"
                        data-testid="studio-card-ratio-slider"
                        type="range"
                        min={CARD_CUSTOM_RATIO_MIN}
                        max={CARD_CUSTOM_RATIO_MAX}
                        step={0.05}
                        value={effectiveHeightFactor}
                        aria-valuetext={`Proporsi tinggi 1 banding ${effectiveHeightFactor.toFixed(2)}`}
                        onChange={(e) => {
                          setPreviewPage('catalog');
                          updateAxis('card_custom_ratio', Number(e.target.value));
                        }}
                        style={{
                          width: '100%',
                          height: '32px',
                          accentColor: 'var(--primary)',
                          cursor: 'pointer',
                        }}
                      />
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.66rem', color: 'var(--text-secondary)' }}>
                        <span>Pendek ({CARD_CUSTOM_RATIO_MIN.toFixed(2)})</span>
                        <span>Persegi (1.00)</span>
                        <span>Panjang ({CARD_CUSTOM_RATIO_MAX.toFixed(2)})</span>
                      </div>
                    </div>

                    {/* 1. Image Framing & Fit */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                        <Frame size={14} style={{ color: 'var(--primary)' }} />
                        <span>Framing &amp; Fit Foto Produk</span>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, minmax(0, 1fr))', gap: '0.5rem' }}>
                        {CARD_IMAGE_FITS.map((fit) => {
                          const active = effectiveImageFit === fit.id;
                          return (
                            <button
                              key={fit.id}
                              type="button"
                              data-card-image-fit-option={fit.id}
                              onClick={() => {
                                setPreviewPage('catalog');
                                updateAxis('card_image_fit', fit.id);
                              }}
                              style={{
                                minHeight: '44px',
                                textAlign: 'left',
                                padding: '0.6rem 0.72rem',
                                borderRadius: '9px',
                                border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                                backgroundColor: active ? 'var(--primary-glow)' : 'var(--bg-deep)',
                                cursor: 'pointer',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.2rem',
                              }}
                            >
                              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: active ? 'var(--primary)' : 'var(--text-primary)' }}>
                                {fit.label}
                              </span>
                              <span style={{ fontSize: '0.67rem', color: 'var(--text-secondary)', lineHeight: 1.35 }}>{fit.desc}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 2. Card Radius Override */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      <div style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                        Kelengkungan Sudut Kartu
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, minmax(0, 1fr))' : 'repeat(5, minmax(0, 1fr))', gap: '0.45rem' }}>
                        {CARD_RADIUS_PRESETS.map((rad) => {
                          const active = effectiveCardRadius === rad.id;
                          return (
                            <button
                              key={rad.id}
                              type="button"
                              data-card-radius-option={rad.id}
                              onClick={() => {
                                setPreviewPage('catalog');
                                updateAxis('card_radius', rad.id);
                              }}
                              style={{
                                minHeight: '42px',
                                padding: '0.45rem 0.55rem',
                                borderRadius: '8px',
                                border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                                backgroundColor: active ? 'var(--primary-glow)' : 'var(--bg-deep)',
                                color: active ? 'var(--primary)' : 'var(--text-primary)',
                                fontSize: '0.72rem',
                                fontWeight: active ? 800 : 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.35rem',
                              }}
                            >
                              <span
                                aria-hidden="true"
                                style={{
                                  width: '13px',
                                  height: '13px',
                                  borderRadius: rad.previewRadius,
                                  border: `1.5px solid ${active ? 'var(--primary)' : 'var(--text-secondary)'}`,
                                  flexShrink: 0,
                                }}
                              />
                              <span>{rad.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 3. Card Elevation Override */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      <div style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                        Bayangan &amp; Elevasi Kartu
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, minmax(0, 1fr))' : 'repeat(4, minmax(0, 1fr))', gap: '0.45rem' }}>
                        {CARD_ELEVATION_PRESETS.map((el) => {
                          const active = effectiveCardElevation === el.id;
                          return (
                            <button
                              key={el.id}
                              type="button"
                              data-card-elevation-option={el.id}
                              onClick={() => {
                                setPreviewPage('catalog');
                                updateAxis('card_elevation', el.id);
                              }}
                              style={{
                                minHeight: '42px',
                                padding: '0.48rem 0.6rem',
                                borderRadius: '8px',
                                border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                                backgroundColor: active ? 'var(--primary-glow)' : 'var(--bg-deep)',
                                color: active ? 'var(--primary)' : 'var(--text-primary)',
                                fontSize: '0.73rem',
                                fontWeight: active ? 800 : 700,
                                cursor: 'pointer',
                              }}
                            >
                              {el.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 4 & 5. Grid Gap + Card Text Alignment */}
                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))', gap: '0.75rem' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                        <div style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                          Jarak Antar Kartu
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.4rem' }}>
                          {GRID_GAP_PRESETS.map((gp) => {
                            const active = effectiveGridGap === gp.id;
                            return (
                              <button
                                key={gp.id}
                                type="button"
                                data-grid-gap-option={gp.id}
                                onClick={() => {
                                  setPreviewPage('catalog');
                                  updateAxis('grid_gap', gp.id);
                                }}
                                style={{
                                  minHeight: '42px',
                                  padding: '0.42rem 0.5rem',
                                  borderRadius: '8px',
                                  border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                                  backgroundColor: active ? 'var(--primary-glow)' : 'var(--bg-deep)',
                                  color: active ? 'var(--primary)' : 'var(--text-primary)',
                                  fontSize: '0.73rem',
                                  fontWeight: active ? 800 : 700,
                                  cursor: 'pointer',
                                }}
                              >
                                {gp.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.35rem' }}>
                          <span style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                            Perataan Teks Kartu
                          </span>
                          {isHorizontalPreview && (
                            <span style={{ fontSize: '0.63rem', color: 'var(--text-secondary)' }}>Rata kiri di Horizontal</span>
                          )}
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.4rem' }}>
                          {CARD_TEXT_ALIGN_PRESETS.map((al) => {
                            const active = effectiveCardAlign === al.id;
                            const AlignIcon = al.id === 'center' ? AlignCenter : AlignLeft;
                            return (
                              <button
                                key={al.id}
                                type="button"
                                data-card-align-option={al.id}
                                disabled={isHorizontalPreview}
                                onClick={() => {
                                  setPreviewPage('catalog');
                                  updateAxis('card_text_align', al.id);
                                }}
                                style={{
                                  minHeight: '42px',
                                  padding: '0.42rem 0.55rem',
                                  borderRadius: '8px',
                                  border: active && !isHorizontalPreview ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                                  backgroundColor: active && !isHorizontalPreview ? 'var(--primary-glow)' : 'var(--bg-deep)',
                                  color: active && !isHorizontalPreview ? 'var(--primary)' : 'var(--text-primary)',
                                  fontSize: '0.73rem',
                                  fontWeight: active ? 800 : 700,
                                  cursor: isHorizontalPreview ? 'not-allowed' : 'pointer',
                                  opacity: isHorizontalPreview ? 0.55 : 1,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '0.32rem',
                                }}
                              >
                                <AlignIcon size={13} />
                                <span>{al.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* 6. Card Hover Motion */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      <div style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                        Gaya Animasi Hover Kartu
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, minmax(0, 1fr))' : 'repeat(5, minmax(0, 1fr))', gap: '0.42rem' }}>
                        {CARD_MOTION_PRESETS.map((mo) => {
                          const active = effectiveCardMotion === mo.id;
                          return (
                            <button
                              key={mo.id}
                              type="button"
                              data-card-motion-option={mo.id}
                              onClick={() => {
                                setPreviewPage('catalog');
                                updateAxis('card_motion', mo.id);
                              }}
                              style={{
                                minHeight: '42px',
                                padding: '0.44rem 0.5rem',
                                borderRadius: '8px',
                                border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                                backgroundColor: active ? 'var(--primary-glow)' : 'var(--bg-deep)',
                                color: active ? 'var(--primary)' : 'var(--text-primary)',
                                fontSize: '0.71rem',
                                fontWeight: active ? 800 : 700,
                                cursor: 'pointer',
                              }}
                            >
                              {mo.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 7. Operational Status Badge Style */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      <div style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                        Gaya Badge Status (Ready Stock / Buka Jadwal)
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, minmax(0, 1fr))' : 'repeat(5, minmax(0, 1fr))', gap: '0.42rem' }}>
                        {BADGE_STYLE_PRESETS.map((bs) => {
                          const active = effectiveBadgeStyle === bs.id;
                          return (
                            <button
                              key={bs.id}
                              type="button"
                              data-badge-style-option={bs.id}
                              onClick={() => {
                                setPreviewPage('catalog');
                                updateAxis('badge_style', bs.id);
                              }}
                              style={{
                                minHeight: '42px',
                                padding: '0.44rem 0.5rem',
                                borderRadius: '8px',
                                border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                                backgroundColor: active ? 'var(--primary-glow)' : 'var(--bg-deep)',
                                color: active ? 'var(--primary)' : 'var(--text-primary)',
                                fontSize: '0.71rem',
                                fontWeight: active ? 800 : 700,
                                cursor: 'pointer',
                              }}
                            >
                              {bs.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 8 & 9. Card CTA Style + Store Cover Banner Ratio */}
                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))', gap: '0.75rem' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                        <div style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                          Gaya Tombol Aksi Kartu
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.4rem' }}>
                          {CARD_CTA_STYLE_PRESETS.map((cta) => {
                            const active = effectiveCardCta === cta.id;
                            return (
                              <button
                                key={cta.id}
                                type="button"
                                data-card-cta-option={cta.id}
                                onClick={() => {
                                  setPreviewPage('catalog');
                                  updateAxis('card_cta_style', cta.id);
                                }}
                                style={{
                                  minHeight: '42px',
                                  padding: '0.42rem 0.5rem',
                                  borderRadius: '8px',
                                  border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                                  backgroundColor: active ? 'var(--primary-glow)' : 'var(--bg-deep)',
                                  color: active ? 'var(--primary)' : 'var(--text-primary)',
                                  fontSize: '0.71rem',
                                  fontWeight: active ? 800 : 700,
                                  cursor: 'pointer',
                                }}
                              >
                                {cta.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.35rem' }}>
                          <span style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                            Proporsi Banner Sampul
                          </span>
                          <span style={{ fontSize: '0.63rem', color: 'var(--text-secondary)' }}>
                            {(storeCoverUrl || '').trim() ? 'Aktif di header' : 'Berlaku saat sampul diisi'}
                          </span>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.4rem' }}>
                          {COVER_RATIO_PRESETS.map((cvr) => {
                            const active = effectiveCoverRatio === cvr.id;
                            return (
                              <button
                                key={cvr.id}
                                type="button"
                                data-cover-ratio-option={cvr.id}
                                onClick={() => {
                                  setPreviewPage('catalog');
                                  updateAxis('cover_ratio', cvr.id);
                                }}
                                style={{
                                  minHeight: '42px',
                                  padding: '0.38rem 0.45rem',
                                  borderRadius: '8px',
                                  border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                                  backgroundColor: active ? 'var(--primary-glow)' : 'var(--bg-deep)',
                                  color: active ? 'var(--primary)' : 'var(--text-primary)',
                                  fontSize: '0.71rem',
                                  fontWeight: active ? 800 : 700,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '0.08rem',
                                }}
                              >
                                <span>{cvr.label}</span>
                                <span style={{ fontSize: '0.6rem', opacity: 0.78 }}>{cvr.ratioLabel}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {hasAdvancedCardOverrides && (
                      <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '0.2rem' }}>
                        <button
                          type="button"
                          data-testid="studio-reset-advanced-card-btn"
                          onClick={() => {
                            setLastInspiration(null);
                            setDraft((prev) => ({
                              ...prev,
                              card_custom_width: 0,
                              card_custom_ratio: 0,
                              card_image_fit: 'cover',
                              card_radius: 'auto',
                              card_elevation: 'auto',
                              grid_gap: 'standard',
                              card_text_align: 'left',
                              card_motion: 'auto',
                              badge_style: 'auto',
                              card_cta_style: 'auto',
                              cover_ratio: 'standard',
                            }));
                          }}
                          style={{
                            minHeight: '36px',
                            padding: '0.35rem 0.72rem',
                            borderRadius: '8px',
                            border: '1px solid var(--border-light)',
                            backgroundColor: 'var(--bg-deep)',
                            color: 'var(--text-primary)',
                            fontSize: '0.71rem',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.32rem',
                            cursor: 'pointer',
                          }}
                        >
                          <RotateCcw size={12} />
                          <span>Reset Kustom Presisi</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
              )}

              {/* 5D. Dedicated Tentang Kami Page Layout (Single Source of Truth) */}
              {(!section || section === 'about') && (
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
                {!isDesktop && !MobileEditor && (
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
              )}
            </div>
          )}
    </>
  );

  if (isMobile && MobileEditor) {
    return (
      <MobileEditor
        key={storeSlug}
        slug={storeSlug || ''}
        draft={draft}
        persisted={persistedConfig}
        title={displayTitle}
        busy={isBusy}
        dirty={isDirty}
        invalidAccent={hasIncompleteHexDraft}
        sample={isUsingSampleProducts}
        axis={activeTab}
        selectAxis={setActiveTab}
        page={previewPage}
        viewport={previewViewport}
        selectPage={setPreviewPage}
        selectViewport={setPreviewViewport}
        preview={renderCanvas()}
        controls={renderControls}
        applyTemplate={handleApplyTemplate}
        restore={setDraft}
        randomize={handleRandomInspiration}
        reset={handleResetDefault}
        save={handleCommitSave}
      />
    );
  }

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      {renderStudioHeader()}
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
          {renderAxisPicker()}
          {renderControls()}
        </div>

        {isDesktop && renderLivePreview()}
      </div>
    </div>
  );
};
