export type PublicPaletteId =
  | 'navy'
  | 'atelier'
  | 'sage'
  | 'pastel'
  | 'nordic'
  | 'velvet'
  | 'obsidian'
  | 'crayon'
  | 'sketchbook'
  | 'chalkboard'
  | 'monochrome'
  | 'sunny'
  | 'blueprint'
  | 'noir-ink'
  | 'kraft'
  | 'risograph'
  | 'sepia';

export type FontPairingId =
  | 'modern'
  | 'editorial'
  | 'swiss'
  | 'artisanal'
  | 'studio'
  | 'classic'
  | 'playful'
  | 'sketch';

export type SurfaceStyleId =
  | 'default'
  | 'hairline'
  | 'elevated'
  | 'sharp'
  | 'glass'
  | 'crayon'
  | 'sketch'
  | 'risograph'
  | 'notebook-tab';

export type HeroLayoutId = 'split' | 'centered' | 'compact';
export type CardRatioId = 'wide' | 'landscape' | 'square' | 'portrait' | 'tall';
export type CardDensityId = 'clean' | 'standard' | 'detailed';
export type CardSizeId = 'compact' | 'standard' | 'large' | 'showcase';
export type MobileColumnsId = '1' | '2';
export type CardOrientationId = 'vertical' | 'horizontal';
export type CardImageFitId = 'cover' | 'contain' | 'framed';
export type CardRadiusId = 'auto' | 'sharp' | 'soft' | 'rounded' | 'organic';
export type CardElevationId = 'auto' | 'flat' | 'soft' | 'offset';
export type GridGapId = 'tight' | 'standard' | 'airy';
export type CardTextAlignId = 'left' | 'center';
export type CardMotionId = 'auto' | 'none' | 'lift' | 'zoom' | 'playful';
export type BadgeStyleId = 'auto' | 'pill' | 'ink' | 'stamp' | 'minimal';
export type CardCTAStyleId = 'auto' | 'full' | 'icon' | 'hidden';
export type CoverRatioId = 'slim' | 'standard' | 'tall';
export type AboutLayoutId = 'bento' | 'editorial' | 'showcase' | 'compact';

export const CARD_CUSTOM_WIDTH_MIN = 185;
export const CARD_CUSTOM_WIDTH_MAX = 440;
export const CARD_CUSTOM_RATIO_MIN = 0.55;
export const CARD_CUSTOM_RATIO_MAX = 1.65;
export type CanvasBgId =
  | 'solid'
  | 'ambient'
  | 'grain'
  | 'dots'
  | 'grid'
  | 'organic'
  | 'crayon-strokes'
  | 'doodle'
  | 'notebook';
export type CanvasIntensityId = 'subtle' | 'balanced' | 'bold';
export type DetailSurfaceId = 'auto' | 'card' | 'transparent';
export type AccentOrnamentId =
  | 'auto'
  | 'none'
  | 'crayon-ribbon'
  | 'sketch-wave'
  | 'riso-stripe'
  | 'notebook-tabs';
export type EffectiveTopOrnamentId = Exclude<AccentOrnamentId, 'auto'>;
export type StoreCoverPosition = 'top' | 'center' | 'bottom';
export type TemplateCategoryId = 'all' | 'editorial' | 'culinary' | 'minimal' | 'artistic' | 'dark';

export interface StorefrontThemeConfig {
  template_id: string;
  palette: PublicPaletteId;
  accent_color: string;
  font_pairing: FontPairingId;
  surface_style: SurfaceStyleId;
  hero_layout: HeroLayoutId;
  card_ratio: CardRatioId;
  card_density: CardDensityId;
  card_size?: CardSizeId;
  card_custom_width?: number;
  card_custom_ratio?: number;
  mobile_columns?: MobileColumnsId;
  card_orientation?: CardOrientationId;
  card_image_fit?: CardImageFitId;
  card_radius?: CardRadiusId;
  card_elevation?: CardElevationId;
  grid_gap?: GridGapId;
  card_text_align?: CardTextAlignId;
  card_motion?: CardMotionId;
  badge_style?: BadgeStyleId;
  card_cta_style?: CardCTAStyleId;
  cover_ratio?: CoverRatioId;
  about_layout: AboutLayoutId;
  canvas_bg: CanvasBgId;
  canvas_intensity?: CanvasIntensityId;
  accent_ornament?: AccentOrnamentId;
  detail_surface?: DetailSurfaceId;
}

export interface PaletteDefinition {
  id: PublicPaletteId;
  name: string;
  desc: string;
  isDark: boolean;
  bgDeep: string;
  bgCard: string;
  bgCardHover: string;
  textPrimary: string;
  textSecondary: string;
  borderLight: string;
  primary: string;
  primaryHover: string;
  onPrimary: string;
  accent: string;
}

export interface FontPairingDefinition {
  id: FontPairingId;
  name: string;
  tagline: string;
  headingFamily: string;
  bodyFamily: string;
  headingLabel: string;
  bodyLabel: string;
  googleFontsHref: string | null;
}

export interface SurfaceStyleDefinition {
  id: SurfaceStyleId;
  name: string;
  desc: string;
  previewRadius: string;
  previewBorderWidth: string;
}

export interface ThemeTemplatePreset {
  id: string;
  name: string;
  vibe: string;
  category: Exclude<TemplateCategoryId, 'all'>;
  desc: string;
  config: StorefrontThemeConfig;
}

export const TEMPLATE_CATEGORIES: ReadonlyArray<{ id: TemplateCategoryId; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'editorial', label: 'Editorial & Fesyen' },
  { id: 'culinary', label: 'Kuliner & Kafe' },
  { id: 'minimal', label: 'Minimalis & Studio' },
  { id: 'artistic', label: 'Krayon & Sketsa' },
  { id: 'dark', label: 'Kreatif & Gelap' },
];

export interface AccessibleAccentResolution {
  primary: string;
  primaryHover: string;
  primaryGlow: string;
  primarySoft: string;
  primaryStrong: string;
  onPrimary: string;
  contrastOnCard: number;
  contrastOnPrimary: number;
  adjusted: boolean;
}

export interface AccentSwatchDefinition {
  name: string;
  hex: string;
}

export interface RandomThemeInspirationResult {
  config: StorefrontThemeConfig;
  styleName: string;
  paletteName: string;
  accentLabel: string;
  summary: string;
}

export const PUBLIC_PALETTES: readonly PaletteDefinition[] = [
  {
    id: 'navy',
    name: 'Biru Putih (Default)',
    desc: 'Bersih, terpercaya, dan serbaguna untuk katalog umum, jasa B2B, serta elektronik.',
    isDark: false,
    bgDeep: '#f8fafc',
    bgCard: '#ffffff',
    bgCardHover: '#f1f5f9',
    textPrimary: '#0f172a',
    textSecondary: '#334155',
    borderLight: '#e2e8f0',
    primary: '#2563eb',
    primaryHover: '#1d4ed8',
    onPrimary: '#ffffff',
    accent: '#1e40af',
  },
  {
    id: 'atelier',
    name: 'Atelier Ivory',
    desc: 'Kertas gading hangat dengan tinta espresso untuk nuansa butik editorial dan kriya.',
    isDark: false,
    bgDeep: '#faf6f0',
    bgCard: '#fffdf9',
    bgCardHover: '#f3ece2',
    textPrimary: '#1f1815',
    textSecondary: '#4e423b',
    borderLight: 'rgba(62, 43, 33, 0.14)',
    primary: '#6b4226',
    primaryHover: '#52311a',
    onPrimary: '#fffdf9',
    accent: '#a47551',
  },
  {
    id: 'sage',
    name: 'Sage & Limestone',
    desc: 'Hijau sage organik dipadukan batu kapur hangat — ideal untuk botani, fauna, kafe, dan wellness.',
    isDark: false,
    bgDeep: '#f4f0e8',
    bgCard: '#ffffff',
    bgCardHover: '#ebe5da',
    textPrimary: '#1e2922',
    textSecondary: '#4a5b50',
    borderLight: 'rgba(82, 120, 99, 0.16)',
    primary: '#41614f',
    primaryHover: '#355040',
    onPrimary: '#ffffff',
    accent: '#d1c2ab',
  },
  {
    id: 'pastel',
    name: 'Blush Porcelain',
    desc: 'Porselen merah muda lembut dengan aksen mawar beludru untuk fesyen, kecantikan, kue, dan florist.',
    isDark: false,
    bgDeep: '#fdf6f7',
    bgCard: '#fffbfc',
    bgCardHover: '#f8ebee',
    textPrimary: '#26171d',
    textSecondary: '#5b434c',
    borderLight: 'rgba(166, 29, 76, 0.14)',
    primary: '#a61d4c',
    primaryHover: '#88163d',
    onPrimary: '#ffffff',
    accent: '#e5a4b4',
  },
  {
    id: 'nordic',
    name: 'Midnight Slate',
    desc: 'Gelap slate tenang ala Skandinavia yang menjaga warna foto produk tetap akurat.',
    isDark: true,
    bgDeep: '#0f141a',
    bgCard: '#17202a',
    bgCardHover: '#202c3a',
    textPrimary: '#f8fafc',
    textSecondary: '#cbd5e1',
    borderLight: 'rgba(142, 176, 204, 0.16)',
    primary: '#7ca0be',
    primaryHover: '#6c8fad',
    onPrimary: '#060c12',
    accent: '#8eb0cc',
  },
  {
    id: 'velvet',
    name: 'Oxblood Velvet',
    desc: 'Plum-burgundy gelap elegan dengan dusty rose — kuat untuk perhiasan, parfum, dan koleksi eksklusif.',
    isDark: true,
    bgDeep: '#130b0f',
    bgCard: '#1d1217',
    bgCardHover: '#291a21',
    textPrimary: '#f7efea',
    textSecondary: '#d8c6cc',
    borderLight: 'rgba(224, 134, 154, 0.18)',
    primary: '#e0869a',
    primaryHover: '#eb9cae',
    onPrimary: '#190a0f',
    accent: '#c9a27e',
  },
  {
    id: 'obsidian',
    name: 'Obsidian Carbon',
    desc: 'Karbon gelap netral murni tanpa tint biru dengan aksen sampanye hangat untuk streetwear, jam tangan, dan galeri.',
    isDark: true,
    bgDeep: '#0c0c0e',
    bgCard: '#161619',
    bgCardHover: '#202025',
    textPrimary: '#fafafa',
    textSecondary: '#d4d4d8',
    borderLight: 'rgba(255, 255, 255, 0.11)',
    primary: '#d4b08c',
    primaryHover: '#e2c3a4',
    onPrimary: '#12100e',
    accent: '#a1a1aa',
  },
  {
    id: 'crayon',
    name: 'Krayon Ceria',
    desc: 'Kertas gambar hangat dengan tinta nila-arang dan krayon merah, biru, kuning, serta hijau yang hidup.',
    isDark: false,
    bgDeep: '#fffbf2',
    bgCard: '#ffffff',
    bgCardHover: '#fff4dc',
    textPrimary: '#1e1b2e',
    textSecondary: '#48425e',
    borderLight: 'rgba(30, 27, 46, 0.20)',
    primary: '#c82337',
    primaryHover: '#a81a2b',
    onPrimary: '#ffffff',
    accent: '#1e6091',
  },
  {
    id: 'sketchbook',
    name: 'Sketsa Kertas',
    desc: 'Kertas katun buku sketsa, tinta India hitam tajam, dan biru pena cetak biru ala studio ilustrator.',
    isDark: false,
    bgDeep: '#f7f4ec',
    bgCard: '#fffef9',
    bgCardHover: '#efeae0',
    textPrimary: '#1a1916',
    textSecondary: '#46443d',
    borderLight: 'rgba(26, 25, 22, 0.22)',
    primary: '#1f4b8f',
    primaryHover: '#17386d',
    onPrimary: '#ffffff',
    accent: '#b45309',
  },
  {
    id: 'chalkboard',
    name: 'Papan Tulis Kapur',
    desc: 'Papan tulis batu gelap matte dengan tulisan kapur putih hangat dan sorotan kapur emas cerah.',
    isDark: true,
    bgDeep: '#111614',
    bgCard: '#181f1c',
    bgCardHover: '#212a26',
    textPrimary: '#f4f1e6',
    textSecondary: '#cdd4cc',
    borderLight: 'rgba(244, 241, 230, 0.18)',
    primary: '#f4c95d',
    primaryHover: '#fae08c',
    onPrimary: '#111614',
    accent: '#86d9b8',
  },
  {
    id: 'monochrome',
    name: 'Hitam Putih',
    desc: 'Monokrom murni kertas putih bersih dan tinta hitam pekat tanpa semburat warna — tajam untuk sketsa, zine, fesyen, dan wireframe.',
    isDark: false,
    bgDeep: '#f5f5f5',
    bgCard: '#ffffff',
    bgCardHover: '#ebebeb',
    textPrimary: '#0a0a0a',
    textSecondary: '#404040',
    borderLight: 'rgba(10, 10, 10, 0.16)',
    primary: '#111111',
    primaryHover: '#2b2b2b',
    onPrimary: '#ffffff',
    accent: '#525252',
  },
  {
    id: 'sunny',
    name: 'Krayon Mentega',
    desc: 'Kertas gambar kuning mentega hangat dengan tinta espresso dan aksen biru krayon kobalt yang ceria.',
    isDark: false,
    bgDeep: '#fef8e4',
    bgCard: '#ffffff',
    bgCardHover: '#fdf0c4',
    textPrimary: '#1f1910',
    textSecondary: '#4d412f',
    borderLight: 'rgba(31, 25, 16, 0.20)',
    primary: '#1850b8',
    primaryHover: '#113c8f',
    onPrimary: '#ffffff',
    accent: '#c2410c',
  },
  {
    id: 'blueprint',
    name: 'Cetak Biru Arsitek',
    desc: 'Biru cyanotype pekat ala cetak biru studio arsitek dengan garis teknis biru langit dan tinta kapur putih.',
    isDark: true,
    bgDeep: '#081424',
    bgCard: '#0d1d33',
    bgCardHover: '#142a47',
    textPrimary: '#f0f7ff',
    textSecondary: '#c4daf2',
    borderLight: 'rgba(125, 211, 252, 0.22)',
    primary: '#7dd3fc',
    primaryHover: '#bae6fd',
    onPrimary: '#071322',
    accent: '#f8fafc',
  },
  {
    id: 'noir-ink',
    name: 'Tinta Hitam Pekat',
    desc: 'Hitam-putih terbalik kontras tinggi dengan kanvas tinta pekat murni dan aksen putih kapur tajam ala zine komik.',
    isDark: true,
    bgDeep: '#090909',
    bgCard: '#141414',
    bgCardHover: '#1f1f1f',
    textPrimary: '#fafafa',
    textSecondary: '#d4d4d4',
    borderLight: 'rgba(255, 255, 255, 0.18)',
    primary: '#f5f5f5',
    primaryHover: '#ffffff',
    onPrimary: '#0a0a0a',
    accent: '#a3a3a3',
  },
  {
    id: 'kraft',
    name: 'Kertas Kraft Kardus',
    desc: 'Kertas kraft cokelat kemasan hangat tanpa pemutih dipadu tinta stempel karat — cocok untuk kriya, kopi, dan kemasan artisan.',
    isDark: false,
    bgDeep: '#f7efdf',
    bgCard: '#fdf9f0',
    bgCardHover: '#ede0c6',
    textPrimary: '#221911',
    textSecondary: '#4d3b2b',
    borderLight: 'rgba(92, 61, 30, 0.24)',
    primary: '#7a3314',
    primaryHover: '#5d250d',
    onPrimary: '#ffffff',
    accent: '#b88852',
  },
  {
    id: 'risograph',
    name: 'Risograph Pink-Biru',
    desc: 'Estetika percetakan risograph Jepang 2-drum warna biru kobalt dan merah muda berry di atas kertas cetak bersih.',
    isDark: false,
    bgDeep: '#f2f5fb',
    bgCard: '#ffffff',
    bgCardHover: '#e7eef9',
    textPrimary: '#101830',
    textSecondary: '#394666',
    borderLight: 'rgba(16, 24, 48, 0.19)',
    primary: '#1545a8',
    primaryHover: '#0f3382',
    onPrimary: '#ffffff',
    accent: '#a81054',
  },
  {
    id: 'sepia',
    name: 'Sepia Arsip',
    desc: 'Kamar gelap arsip cokelat espresso pekat dengan teks perkamen hangat dan tinta amber sepia klasik.',
    isDark: true,
    bgDeep: '#140f0b',
    bgCard: '#1e1711',
    bgCardHover: '#292018',
    textPrimary: '#f6ecde',
    textSecondary: '#d9c8b4',
    borderLight: 'rgba(230, 185, 122, 0.20)',
    primary: '#e6b97a',
    primaryHover: '#f2ce9c',
    onPrimary: '#140f0b',
    accent: '#d4a373',
  },
] as const;

export const PALETTE_MAP: Record<PublicPaletteId, PaletteDefinition> = PUBLIC_PALETTES.reduce(
  (acc, p) => {
    acc[p.id] = p;
    return acc;
  },
  {} as Record<PublicPaletteId, PaletteDefinition>,
);

export const FONT_PAIRINGS: readonly FontPairingDefinition[] = [
  {
    id: 'modern',
    name: 'Modern Geometric',
    tagline: 'Lugas, bersih, dan serbaguna untuk semua kategori katalog.',
    headingFamily: "'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    bodyFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    headingLabel: 'Outfit',
    bodyLabel: 'Plus Jakarta Sans',
    googleFontsHref: null, // Already loaded in base index.css
  },
  {
    id: 'editorial',
    name: 'Editorial Boutique',
    tagline: 'Serif majalah ramping dipadu sans bersih bergaya butik & Gen Z.',
    headingFamily: "'Cormorant Garamond', Georgia, 'Times New Roman', serif",
    bodyFamily: "'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    headingLabel: 'Cormorant Garamond',
    bodyLabel: 'DM Sans',
    googleFontsHref: null, // Preloaded in index.html
  },
  {
    id: 'swiss',
    name: 'Swiss Minimal',
    tagline: 'Tipografi presisi netral ala galeri desain dan studio teknologi.',
    headingFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    bodyFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    headingLabel: 'Inter Display',
    bodyLabel: 'Inter',
    googleFontsHref:
      'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap',
  },
  {
    id: 'artisanal',
    name: 'Artisanal Organic',
    tagline: 'Serif lembut berkarakter hangat — cocok untuk kuliner, kerajinan, dan kafe.',
    headingFamily: "'Fraunces', Georgia, serif",
    bodyFamily: "'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    headingLabel: 'Fraunces',
    bodyLabel: 'DM Sans',
    googleFontsHref:
      'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,600;0,9..144,700;1,9..144,500&display=swap',
  },
  {
    id: 'studio',
    name: 'Studio Creative',
    tagline: 'Geometris tegas berkarakter arsitektural untuk brand kreatif & digital.',
    headingFamily: "'Space Grotesk', -apple-system, BlinkMacSystemFont, sans-serif",
    bodyFamily: "'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    headingLabel: 'Space Grotesk',
    bodyLabel: 'DM Sans',
    googleFontsHref:
      'https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&display=swap',
  },
  {
    id: 'classic',
    name: 'Timeless Luxury',
    tagline: 'Serif kontras tinggi yang anggun untuk fesyen, parfum, dan perhiasan.',
    headingFamily: "'Playfair Display', Georgia, serif",
    bodyFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    headingLabel: 'Playfair Display',
    bodyLabel: 'Plus Jakarta Sans',
    googleFontsHref:
      'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,500&display=swap',
  },
  {
    id: 'playful',
    name: 'Krayon Playful',
    tagline: 'Huruf membulat hangat penuh karakter ceria untuk tema krayon, mainan, kue, dan brand kreatif.',
    headingFamily: "'Fredoka', 'Outfit', -apple-system, BlinkMacSystemFont, sans-serif",
    bodyFamily: "'Nunito', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    headingLabel: 'Fredoka',
    bodyLabel: 'Nunito',
    googleFontsHref:
      'https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Nunito:wght@400;500;600;700;800&display=swap',
  },
  {
    id: 'sketch',
    name: 'Hand-Drawn Sketch',
    tagline: 'Tipografi tulisan tangan sketsa autentik dipadu teks bersih untuk nuansa buku sketsa dan doodle.',
    headingFamily: "'Patrick Hand', 'Architects Daughter', Georgia, cursive, sans-serif",
    bodyFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    headingLabel: 'Patrick Hand',
    bodyLabel: 'Plus Jakarta Sans',
    googleFontsHref:
      'https://fonts.googleapis.com/css2?family=Patrick+Hand&display=swap',
  },
] as const;

export const FONT_PAIRING_MAP: Record<FontPairingId, FontPairingDefinition> = FONT_PAIRINGS.reduce(
  (acc, fp) => {
    acc[fp.id] = fp;
    return acc;
  },
  {} as Record<FontPairingId, FontPairingDefinition>,
);

export const SURFACE_STYLES: readonly SurfaceStyleDefinition[] = [
  {
    id: 'default',
    name: 'Standar Catavor',
    desc: 'Sudut membulat seimbang (14px) dengan bayangan ringan.',
    previewRadius: '12px',
    previewBorderWidth: '1px',
  },
  {
    id: 'hairline',
    name: 'Editorial Hairline',
    desc: 'Bingkai tipis 1px, sudut rapi 10px, label kategori uppercase bergaya majalah.',
    previewRadius: '8px',
    previewBorderWidth: '1px',
  },
  {
    id: 'elevated',
    name: 'Soft Boutique',
    desc: 'Kartu lapang membulat 16px, tombol kapsul lembut, dan bayangan halus.',
    previewRadius: '16px',
    previewBorderWidth: '1px',
  },
  {
    id: 'sharp',
    name: 'Swiss Crisp',
    desc: 'Sudut arsitektural tegas 4px dengan garis batas kontras bersih.',
    previewRadius: '4px',
    previewBorderWidth: '1.5px',
  },
  {
    id: 'glass',
    name: 'Frosted Atelier',
    desc: 'Permukaan kaca buram transparan elegan dengan pantulan tepi halus.',
    previewRadius: '12px',
    previewBorderWidth: '1px',
  },
  {
    id: 'crayon',
    name: 'Krayon Ceria',
    desc: 'Bingkai organik tegas dengan pita krayon 4 warna, bayangan cetak berwarna, dan animasi pantul interaktif.',
    previewRadius: '18px 13px 20px 12px',
    previewBorderWidth: '2.5px',
  },
  {
    id: 'sketch',
    name: 'Sketsa Garis Tangan',
    desc: 'Garis tangan asimetris, pembatas wireframe putus-putus, coretan stabilo, dan animasi goyang sketsa interaktif.',
    previewRadius: '255px 14px 225px 15px / 14px 225px 15px 255px',
    previewBorderWidth: '2px',
  },
  {
    id: 'risograph',
    name: 'Stempel & Risograph',
    desc: 'Efek cetak offset duotone 2 lapis, badge stempel karet miring, dan tombol ink-press berbingkai ganda ala zine cetak.',
    previewRadius: '5px',
    previewBorderWidth: '2px',
  },
  {
    id: 'notebook-tab',
    name: 'Tab Buku Catatan',
    desc: 'Label kategori bergaya tab indeks buku catatan, kartu tumpukan kertas tipis, dan tombol binder taktil yang menapak.',
    previewRadius: '8px 8px 3px 3px',
    previewBorderWidth: '1.5px',
  },
] as const;

export const HERO_LAYOUTS: ReadonlyArray<{ id: HeroLayoutId; name: string; desc: string }> = [
  {
    id: 'split',
    name: 'Klasik Sejajar',
    desc: 'Logo & identitas di kiri, tombol aksi di kanan — informatif dan seimbang.',
  },
  {
    id: 'centered',
    name: 'Butik Tengah',
    desc: 'Identitas toko dan judul editorial simetris di tengah ala lookbook.',
  },
  {
    id: 'compact',
    name: 'Ringkas Fokus Produk',
    desc: 'Header tipis hemat ruang agar daftar produk langsung terlihat di atas layar.',
  },
];

export const CARD_RATIOS: ReadonlyArray<{
  id: CardRatioId;
  name: string;
  ratioLabel: string;
  aspectCss: string;
  heightFactor: number;
  desc: string;
}> = [
  {
    id: 'wide',
    name: 'Layar Lebar',
    ratioLabel: '16 : 9',
    aspectCss: '16 / 9',
    heightFactor: 0.56,
    desc: 'Paling pendek & lebar — pas untuk banner jasa, properti, kursus, atau digital.',
  },
  {
    id: 'landscape',
    name: 'Sinematik',
    ratioLabel: '4 : 3',
    aspectCss: '4 / 3',
    heightFactor: 0.75,
    desc: 'Pendek proporsional untuk jasa, studio kreatif, digital, dan properti.',
  },
  {
    id: 'square',
    name: 'Persegi',
    ratioLabel: '1 : 1',
    aspectCss: '1 / 1',
    heightFactor: 1.0,
    desc: 'Proporsi seimbang universal yang rapi untuk hampir semua jenis item.',
  },
  {
    id: 'portrait',
    name: 'Lookbook',
    ratioLabel: '4 : 5',
    aspectCss: '4 / 5',
    heightFactor: 1.25,
    desc: 'Panjang estetik ala katalog fesyen, parfum, kerajinan, dan kuliner.',
  },
  {
    id: 'tall',
    name: 'Poster Tinggi',
    ratioLabel: '2 : 3',
    aspectCss: '2 / 3',
    heightFactor: 1.5,
    desc: 'Paling panjang bergaya majalah & poster untuk koleksi editorial dan busana.',
  },
];

export const CARD_SIZES: ReadonlyArray<{
  id: CardSizeId;
  name: string;
  badge: string;
  horizontalBadge: string;
  minWidthPx: number;
  desc: string;
}> = [
  {
    id: 'compact',
    name: 'Ringkas',
    badge: '4–5 Kolom',
    horizontalBadge: '3 Kolom',
    minWidthPx: 215,
    desc: 'Kartu lebih ramping untuk menampilkan banyak produk sekaligus di layar.',
  },
  {
    id: 'standard',
    name: 'Sedang',
    badge: '3–4 Kolom',
    horizontalBadge: '2 Kolom',
    minWidthPx: 280,
    desc: 'Skala standar seimbang untuk sebagian besar etalase katalog.',
  },
  {
    id: 'large',
    name: 'Besar',
    badge: '3 Kolom',
    horizontalBadge: '2 Kolom Lebar',
    minWidthPx: 340,
    desc: 'Kartu lebih lebar agar foto produk dan tipografi tampil lebih lega.',
  },
  {
    id: 'showcase',
    name: 'Showcase',
    badge: '2 Kolom',
    horizontalBadge: '1 Kolom Penuh',
    minWidthPx: 420,
    desc: 'Kartu editorial jumbo untuk koleksi unggulan dan foto detail tinggi.',
  },
];

export const MOBILE_COLUMN_PRESETS: ReadonlyArray<{
  id: MobileColumnsId;
  label: string;
  desc: string;
}> = [
  { id: '2', label: '2 Kolom', desc: 'Rapat & cepat dijelajahi di layar HP.' },
  { id: '1', label: '1 Kolom Besar', desc: 'Foto penuh selebar layar seperti feed katalog.' },
];

export const CARD_ORIENTATIONS: ReadonlyArray<{
  id: CardOrientationId;
  label: string;
  desc: string;
}> = [
  { id: 'vertical', label: 'Vertikal', desc: 'Foto di atas, judul dan harga di bawah.' },
  { id: 'horizontal', label: 'Horizontal (Daftar)', desc: 'Foto di kiri, detail dan harga di kanan.' },
];

export const CARD_IMAGE_FITS: ReadonlyArray<{
  id: CardImageFitId;
  label: string;
  desc: string;
}> = [
  { id: 'cover', label: 'Isi Penuh', desc: 'Foto memenuhi bingkai rapi tanpa ruang kosong.' },
  { id: 'contain', label: 'Utuh Tanpa Potong', desc: 'Seluruh objek foto tampil utuh, ideal untuk kemasan atau PNG.' },
  { id: 'framed', label: 'Bingkai Galeri', desc: 'Foto diberi jarak tepi seperti kartu polaroid atau pameran.' },
];

export const CARD_RADIUS_PRESETS: ReadonlyArray<{
  id: CardRadiusId;
  label: string;
  previewRadius: string;
}> = [
  { id: 'auto', label: 'Ikuti Gaya', previewRadius: '10px' },
  { id: 'sharp', label: 'Tegas', previewRadius: '4px' },
  { id: 'soft', label: 'Halus', previewRadius: '10px' },
  { id: 'rounded', label: 'Lengkung', previewRadius: '20px' },
  { id: 'organic', label: 'Organik', previewRadius: '18px 10px 20px 11px / 11px 20px 10px 18px' },
];

export const CARD_ELEVATION_PRESETS: ReadonlyArray<{
  id: CardElevationId;
  label: string;
  desc: string;
}> = [
  { id: 'auto', label: 'Ikuti Gaya', desc: 'Menyesuaikan gaya permukaan aktif.' },
  { id: 'flat', label: 'Datar', desc: 'Tanpa bayangan untuk tampilan garis bersih.' },
  { id: 'soft', label: 'Melayang', desc: 'Bayangan halus memberi kesan kedalaman modern.' },
  { id: 'offset', label: 'Tegas Offset', desc: 'Bayangan padat bergaya cetak retro / zine.' },
];

export const GRID_GAP_PRESETS: ReadonlyArray<{
  id: GridGapId;
  label: string;
  desc: string;
}> = [
  { id: 'tight', label: 'Rapat', desc: 'Jarak tipis ala galeri foto.' },
  { id: 'standard', label: 'Standar', desc: 'Jarak bernapas seimbang.' },
  { id: 'airy', label: 'Lapang', desc: 'Ruang ekstra lega ala katalog butik.' },
];

export const CARD_TEXT_ALIGN_PRESETS: ReadonlyArray<{
  id: CardTextAlignId;
  label: string;
  desc: string;
}> = [
  { id: 'left', label: 'Rata Kiri', desc: 'Mudah dipindai cepat dari atas ke bawah.' },
  { id: 'center', label: 'Rata Tengah', desc: 'Simetris elegan untuk fesyen, parfum, dan perhiasan.' },
];

export const CARD_MOTION_PRESETS: ReadonlyArray<{
  id: CardMotionId;
  label: string;
  desc: string;
}> = [
  { id: 'auto', label: 'Ikuti Gaya', desc: 'Menyesuaikan animasi bawaan gaya permukaan.' },
  { id: 'none', label: 'Tenang', desc: 'Statis tanpa loncatan gerak untuk fokus maksimal.' },
  { id: 'lift', label: 'Angkat Halus', desc: 'Kartu terangkat ringan saat disentuh kursor.' },
  { id: 'zoom', label: 'Fokus Foto', desc: 'Kartu diam stabil, hanya foto membesar halus.' },
  { id: 'playful', label: 'Pantul Kreatif', desc: 'Gerak pegas ringan dengan kemiringan ekspresif.' },
];

export const BADGE_STYLE_PRESETS: ReadonlyArray<{
  id: BadgeStyleId;
  label: string;
  desc: string;
}> = [
  { id: 'auto', label: 'Ikuti Gaya', desc: 'Menyesuaikan karakter gaya permukaan aktif.' },
  { id: 'pill', label: 'Pil Modern', desc: 'Lencana bulat modern berwarna status tegas.' },
  { id: 'ink', label: 'Label Tinta', desc: 'Kertas kontras tinggi bergaris tinta dan bayangan.' },
  { id: 'stamp', label: 'Stempel', desc: 'Bingkai ganda putus-putus ala stempel cetak.' },
  { id: 'minimal', label: 'Minimalis', desc: 'Transparan bersih dengan titik indikator kecil.' },
];

export const CARD_CTA_STYLE_PRESETS: ReadonlyArray<{
  id: CardCTAStyleId;
  label: string;
  desc: string;
}> = [
  { id: 'auto', label: 'Ikuti Lebar', desc: 'Menyesuaikan otomatis dengan lebar kolom kartu.' },
  { id: 'full', label: 'Tombol Penuh', desc: 'Tombol selebar kartu di bawah harga agar mudah ditekan.' },
  { id: 'icon', label: 'Ikon Ringkas', desc: 'Panah bulat kecil agar harga panjang lebih lega.' },
  { id: 'hidden', label: 'Sembunyikan', desc: 'Tampilan bersih tanpa tombol, cukup klik kartu.' },
];

export const COVER_RATIO_PRESETS: ReadonlyArray<{
  id: CoverRatioId;
  label: string;
  ratioLabel: string;
  desc: string;
}> = [
  { id: 'slim', label: 'Tipis', ratioLabel: '4 : 1', desc: 'Hemat ruang atas agar produk cepat terlihat.' },
  { id: 'standard', label: 'Standar', ratioLabel: '3 : 1', desc: 'Proporsi seimbang untuk sebagian besar foto sampul.' },
  { id: 'tall', label: 'Tinggi', ratioLabel: '2.2 : 1', desc: 'Banner sampul lebar dramatis ala halaman majalah.' },
];

export function sanitizeCardCustomWidth(raw: unknown): number {
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : 0;
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.max(CARD_CUSTOM_WIDTH_MIN, Math.min(CARD_CUSTOM_WIDTH_MAX, Math.round(num)));
}

export function sanitizeCardCustomRatio(raw: unknown): number {
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : 0;
  if (!Number.isFinite(num) || num <= 0) return 0;
  const clamped = Math.max(CARD_CUSTOM_RATIO_MIN, Math.min(CARD_CUSTOM_RATIO_MAX, num));
  return Math.round(clamped * 100) / 100;
}

export function resolveEffectiveCardAspectCss(ratio: CardRatioId, customRatio?: number | null): string {
  const cleanCustom = sanitizeCardCustomRatio(customRatio);
  if (cleanCustom > 0) {
    return `1 / ${cleanCustom}`;
  }
  const found = CARD_RATIOS.find((r) => r.id === ratio);
  return found ? found.aspectCss : '1 / 1';
}

export function resolveEffectiveCardHeightFactor(ratio: CardRatioId, customRatio?: number | null): number {
  const cleanCustom = sanitizeCardCustomRatio(customRatio);
  if (cleanCustom > 0) return cleanCustom;
  const found = CARD_RATIOS.find((r) => r.id === ratio);
  return found ? found.heightFactor : 1.0;
}

export function resolveCardRatioDisplayLabel(ratio: CardRatioId, customRatio?: number | null): string {
  const cleanCustom = sanitizeCardCustomRatio(customRatio);
  if (cleanCustom > 0) {
    return `1 : ${cleanCustom.toFixed(2)}`;
  }
  const found = CARD_RATIOS.find((r) => r.id === ratio);
  return found ? found.ratioLabel.replace(/\s+/g, '') : '1:1';
}

export function resolveEffectiveCardMinWidthPx(size?: CardSizeId | null, customWidth?: number | null): number {
  const cleanCustom = sanitizeCardCustomWidth(customWidth);
  if (cleanCustom > 0) return cleanCustom;
  const found = CARD_SIZES.find((s) => s.id === size);
  return found ? found.minWidthPx : 280;
}

export interface StudioPreviewGridLayout {
  columns: number;
  gridTemplateColumns: string;
  sampleCount: number;
  columnSummaryLabel: string;
  viewportLabel: string;
  miniatureTier: 'full' | 'compact' | 'micro';
}

/**
 * Mirrors real storefront CSS grid tracks (modularStorefrontEngine.css at 1440px Desktop
 * ~1280px catalog container vs <768px Mobile) so Live Preview always matches both the
 * option badges and the live public storefront without contradicting Desktop vs HP columns.
 */
export function resolveStudioPreviewGridLayout(
  cfg: Pick<StorefrontThemeConfig, 'card_size' | 'card_custom_width' | 'card_orientation' | 'mobile_columns'>,
  viewport: 'desktop' | 'mobile',
): StudioPreviewGridLayout {
  const orientation: CardOrientationId = cfg.card_orientation === 'horizontal' ? 'horizontal' : 'vertical';
  const cardSize: CardSizeId = cfg.card_size || 'standard';
  const customWidth = sanitizeCardCustomWidth(cfg.card_custom_width);
  const mobileCols: MobileColumnsId = cfg.mobile_columns === '1' ? '1' : '2';

  if (viewport === 'mobile') {
    if (orientation === 'horizontal') {
      return {
        columns: 1,
        gridTemplateColumns: '1fr',
        sampleCount: 2,
        columnSummaryLabel: '1 Kolom Horizontal',
        viewportLabel: 'Horizontal · Pratinjau HP',
        miniatureTier: 'full',
      };
    }
    if (mobileCols === '1') {
      return {
        columns: 1,
        gridTemplateColumns: '1fr',
        sampleCount: 2,
        columnSummaryLabel: '1 Kolom Besar',
        viewportLabel: 'Vertikal · Pratinjau HP',
        miniatureTier: 'full',
      };
    }
    return {
      columns: 2,
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      sampleCount: 2,
      columnSummaryLabel: '2 Kolom',
      viewportLabel: 'Vertikal · Pratinjau HP',
      miniatureTier: 'compact',
    };
  }

  // Desktop preview (calibrated to 1440px Desktop ~1280px catalog container, gap ~22px)
  const DESKTOP_CONTAINER_PX = 1280;
  const DESKTOP_GAP_PX = 22;

  if (orientation === 'horizontal') {
    let cols: number;
    let columnSummaryLabel: string;
    if (customWidth > 0) {
      const horizMinW = Math.round(customWidth * 1.48);
      cols = Math.max(1, Math.min(3, Math.floor((DESKTOP_CONTAINER_PX + DESKTOP_GAP_PX) / (horizMinW + DESKTOP_GAP_PX))));
      columnSummaryLabel = cols === 1 ? '1 Kolom Penuh' : `${cols} Kolom`;
    } else if (cardSize === 'showcase') {
      cols = 1;
      columnSummaryLabel = '1 Kolom Penuh';
    } else if (cardSize === 'compact') {
      cols = 3;
      columnSummaryLabel = '3 Kolom';
    } else if (cardSize === 'large') {
      cols = 2;
      columnSummaryLabel = '2 Kolom Lebar';
    } else {
      cols = 2;
      columnSummaryLabel = '2 Kolom';
    }

    return {
      columns: cols,
      gridTemplateColumns: cols === 1 ? '1fr' : `repeat(${cols}, minmax(0, 1fr))`,
      sampleCount: cols === 1 ? 2 : cols,
      columnSummaryLabel,
      viewportLabel: `Horizontal · ${columnSummaryLabel} Desktop`,
      miniatureTier: cols === 1 ? 'full' : cols === 2 ? 'compact' : 'micro',
    };
  }

  // Vertical Desktop preview: compact=5, standard=4, large=3, showcase=2 (never collapses to 1 col on Desktop)
  let cols: number;
  if (customWidth > 0) {
    cols = Math.max(2, Math.min(5, Math.floor((DESKTOP_CONTAINER_PX + DESKTOP_GAP_PX) / (customWidth + DESKTOP_GAP_PX))));
  } else if (cardSize === 'compact') {
    cols = 5;
  } else if (cardSize === 'standard') {
    cols = 4;
  } else if (cardSize === 'large') {
    cols = 3;
  } else {
    cols = 2;
  }

  return {
    columns: cols,
    gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
    sampleCount: cols,
    columnSummaryLabel: `${cols} Kolom`,
    viewportLabel: `Vertikal · ${cols} Kolom Desktop · HP ${mobileCols} Kolom`,
    miniatureTier: cols <= 2 ? 'full' : cols === 3 ? 'compact' : 'micro',
  };
}

export function hasAdvancedCardCustomizations(cfg: StorefrontThemeConfig): boolean {
  return Boolean(
    sanitizeCardCustomWidth(cfg.card_custom_width) > 0 ||
      sanitizeCardCustomRatio(cfg.card_custom_ratio) > 0 ||
      (cfg.card_image_fit && cfg.card_image_fit !== 'contain') ||
      (cfg.card_radius && cfg.card_radius !== 'auto') ||
      (cfg.card_elevation && cfg.card_elevation !== 'auto') ||
      (cfg.grid_gap && cfg.grid_gap !== 'standard') ||
      (cfg.card_text_align && cfg.card_text_align !== 'left') ||
      (cfg.card_motion && cfg.card_motion !== 'auto') ||
      (cfg.badge_style && cfg.badge_style !== 'auto') ||
      (cfg.card_cta_style && cfg.card_cta_style !== 'auto') ||
      (cfg.cover_ratio && cfg.cover_ratio !== 'standard'),
  );
}

export const CARD_DENSITIES: ReadonlyArray<{ id: CardDensityId; name: string; desc: string }> = [
  {
    id: 'clean',
    name: 'Galeri Bersih',
    desc: 'Fokus foto, judul, dan harga — menyembunyikan baris spec sekunder.',
  },
  {
    id: 'standard',
    name: 'Standar Seimbang',
    desc: 'Menampilkan kategori, judul, ringkasan spec, harga, dan tombol aksi.',
  },
  {
    id: 'detailed',
    name: 'Informatif Lengkap',
    desc: 'Menampilkan seluruh atribut ringkas dan label harga secara eksplisit.',
  },
];

export const ABOUT_LAYOUTS: ReadonlyArray<{ id: AboutLayoutId; name: string; tag: string; desc: string }> = [
  {
    id: 'bento',
    name: 'Bento Seimbang',
    tag: '2 Kolom',
    desc: 'Cerita merek & keunggulan di kiri, saluran resmi & kontak terstruktur di kanan.',
  },
  {
    id: 'editorial',
    name: 'Editorial Majalah',
    tag: 'Cerita Tengah',
    desc: 'Judul & logo simetris di tengah, kolom baca tenang, dan grid komitmen simetris.',
  },
  {
    id: 'showcase',
    name: 'Hero Banner Merek',
    tag: 'Fokus Identitas',
    desc: 'Banner profil lebar dengan tombol aksi cepat di bagian atas, lalu cerita & kontak di bawah.',
  },
  {
    id: 'compact',
    name: 'Fokus Kontak Cepat',
    tag: 'Contact-First',
    desc: 'Alamat, jam buka, WhatsApp, dan tautan resmi tampil lebih dulu agar mudah dihubungi.',
  },
];

export const CANVAS_BG_PRESETS: ReadonlyArray<{ id: CanvasBgId; name: string; tag: string; desc: string }> = [
  {
    id: 'solid',
    name: 'Polos Bersih',
    tag: 'Default',
    desc: 'Kanvas warna solid tenang tanpa pola — maksimal untuk fokus ke katalog berjumlah besar.',
  },
  {
    id: 'ambient',
    name: 'Aura Lembut',
    tag: 'Cocok untuk Glass',
    desc: 'Pendar cahaya radial halus dari warna aksen toko yang menghidupkan kartu kaca buram.',
  },
  {
    id: 'grain',
    name: 'Kertas Grain',
    tag: 'Editorial',
    desc: 'Tekstur serat kertas mikro sangat samar ala majalah butik, kedai kopi, parfum, dan skincare.',
  },
  {
    id: 'dots',
    name: 'Titik Mikro',
    tag: 'Studio',
    desc: 'Matriks titik arsitektural halus yang rapi untuk studio desain, jasa kreatif, dan produk digital.',
  },
  {
    id: 'grid',
    name: 'Grid Editorial',
    tag: 'Swiss Crisp',
    desc: 'Garis kotak presisi 1px tipis yang serasi dengan sudut arsitektural tegas dan galeri modern.',
  },
  {
    id: 'organic',
    name: 'Kontur Organik',
    tag: 'Botani & Craft',
    desc: 'Garis lengkung kontur tipis sangat samar untuk toko botani, tanaman, kuliner artisan, dan wellness.',
  },
  {
    id: 'crayon-strokes',
    name: 'Goresan Krayon',
    tag: 'Penuh Warna',
    desc: 'Coretan krayon warna-warni samar dengan pendar pastel lembut dan gerak lambat halus yang hidup.',
  },
  {
    id: 'doodle',
    name: 'Coretan Doodle',
    tag: 'Hand-Drawn',
    desc: 'Motif coretan pena sketsa (panah, bintang, kotak wireframe, garis bergelombang) adaptif terang & gelap.',
  },
  {
    id: 'notebook',
    name: 'Kertas Sketsa Grid',
    tag: 'Wireframe',
    desc: 'Grid milimeter kertas drafting berjenjang ala buku sketsa arsitek dan studio wireframe.',
  },
];

export const CANVAS_INTENSITY_PRESETS: ReadonlyArray<{
  id: CanvasIntensityId;
  label: string;
  desc: string;
  multiplier: number;
}> = [
  {
    id: 'subtle',
    label: 'Halus',
    desc: 'Samar seperti watermark kertas untuk fokus maksimal pada foto produk.',
    multiplier: 0.58,
  },
  {
    id: 'balanced',
    label: 'Seimbang',
    desc: 'Kalibrasi bawaan studio yang pas untuk etalase, Kartu Story, dan Poster QR.',
    multiplier: 1.0,
  },
  {
    id: 'bold',
    label: 'Tegas',
    desc: 'Motif tekstur lebih kuat dan ekspresif untuk gaya kreatif, zine, dan krayon.',
    multiplier: 1.55,
  },
];

export const DETAIL_SURFACE_PRESETS: ReadonlyArray<{
  id: DetailSurfaceId;
  label: string;
  desc: string;
}> = [
  {
    id: 'auto',
    label: 'Otomatis',
    desc: 'Otomatis memakai kartu pelindung saat kanvas berpola (kotak/titik/sketsa), tetap ringan di latar polos.',
  },
  {
    id: 'card',
    label: 'Kartu Jelas',
    desc: 'Seluruh bagian detail item selalu dibingkai permukaan kartu solid agar teks tegas di semua latar.',
  },
  {
    id: 'transparent',
    label: 'Transparan',
    desc: 'Bagian detail menyatu langsung dengan latar halaman tanpa bingkai kartu pembungkus.',
  },
];

export const ACCENT_ORNAMENT_PRESETS: ReadonlyArray<{
  id: AccentOrnamentId;
  label: string;
  shortLabel: string;
  desc: string;
}> = [
  {
    id: 'auto',
    label: 'Ikuti Kartu',
    shortLabel: 'Otomatis',
    desc: 'Menyesuaikan otomatis dengan gaya permukaan kartu yang aktif.',
  },
  {
    id: 'none',
    label: 'Tanpa Strip',
    shortLabel: 'Polos',
    desc: 'Puncak hero dan poster bersih tanpa pita atau garis dekoratif tambahan.',
  },
  {
    id: 'crayon-ribbon',
    label: 'Pita Krayon',
    shortLabel: 'Pita 4-Warna',
    desc: 'Pita krayon 4 warna ceria di tepi atas hero, Kartu Story, dan Poster QR.',
  },
  {
    id: 'sketch-wave',
    label: 'Gelombang Sketsa',
    shortLabel: 'Gelombang',
    desc: 'Garis gelombang tinta tangan tipis di puncak hero dan poster.',
  },
  {
    id: 'riso-stripe',
    label: 'Strip Risograph',
    shortLabel: 'Strip Riso',
    desc: 'Pola garis diagonal cetak risograph yang tegas ala zine dan studio cetak.',
  },
  {
    id: 'notebook-tabs',
    label: 'Tab Buku Catatan',
    shortLabel: 'Tab Indeks',
    desc: 'Tiga tab pembatas indeks dan garis perforasi putus-putus ala arsip.',
  },
];

export function resolveCanvasIntensityMultiplier(intensity?: CanvasIntensityId | null): number {
  if (intensity === 'subtle') return 0.58;
  if (intensity === 'bold') return 1.55;
  return 1.0;
}

export function resolveEffectiveTopOrnament(
  surfaceStyle: SurfaceStyleId,
  accentOrnament?: AccentOrnamentId | null,
): EffectiveTopOrnamentId {
  if (accentOrnament && accentOrnament !== 'auto') {
    return accentOrnament;
  }
  if (surfaceStyle === 'crayon') return 'crayon-ribbon';
  if (surfaceStyle === 'sketch') return 'sketch-wave';
  if (surfaceStyle === 'risograph') return 'riso-stripe';
  if (surfaceStyle === 'notebook-tab') return 'notebook-tabs';
  return 'none';
}

/**
 * Mode-aware curated accent swatches — mathematically calibrated so every single swatch
 * achieves >= 4.6:1 contrast across all palettes in its mode (zero silent color shift).
 */
export const LIGHT_ACCENT_SWATCHES: readonly AccentSwatchDefinition[] = [
  { name: 'Jet Black', hex: '#0a0a0a' },
  { name: 'Graphite Pencil', hex: '#44444a' },
  { name: 'Obsidian Ink', hex: '#18181b' },
  { name: 'Royal Cobalt', hex: '#1d4ed8' },
  { name: 'Blueprint Indigo', hex: '#1d3b8b' },
  { name: 'Teal Marker', hex: '#0f6069' },
  { name: 'Coffee Forest', hex: '#006241' },
  { name: 'Botanical Pine', hex: '#224228' },
  { name: 'Matcha Pine', hex: '#375845' },
  { name: 'Ochre Mustard', hex: '#854d0e' },
  { name: 'Sepia Ink', hex: '#5c3d1e' },
  { name: 'Espresso', hex: '#6b4226' },
  { name: 'Terracotta', hex: '#9a431d' },
  { name: 'Crayon Crimson', hex: '#9f152a' },
  { name: 'Coral Crimson', hex: '#b01038' },
  { name: 'Riso Magenta', hex: '#a81054' },
  { name: 'Velvet Rose', hex: '#a61d4c' },
  { name: 'Plum Berry', hex: '#7e224b' },
];

export const DARK_ACCENT_SWATCHES: readonly AccentSwatchDefinition[] = [
  { name: 'Pure Chalk White', hex: '#ffffff' },
  { name: 'Ivory Chalk', hex: '#e4e4e7' },
  { name: 'Graphite Silver', hex: '#c8ccd4' },
  { name: 'Blueprint Cyan', hex: '#7dd3fc' },
  { name: 'Mist Slate', hex: '#88aed0' },
  { name: 'Linear Indigo', hex: '#9aa4ff' },
  { name: 'Chalk Lavender', hex: '#c7a6ff' },
  { name: 'Mint Emerald', hex: '#5cd6a5' },
  { name: 'Soft Sage', hex: '#86c5a3' },
  { name: 'Chalk Lemon', hex: '#f4d05c' },
  { name: 'Parchment Gold', hex: '#edd19b' },
  { name: 'Sand Amber', hex: '#e2b56c' },
  { name: 'Champagne Gold', hex: '#d4b08c' },
  { name: 'Crayon Peach', hex: '#f7a072' },
  { name: 'Warm Terracotta', hex: '#e2906b' },
  { name: 'Riso Bubblegum', hex: '#f794be' },
  { name: 'Coral Blush', hex: '#f28b9c' },
  { name: 'Dusty Rose', hex: '#e0869a' },
];

/** Backward-compatible default export (Light mode curated swatches). */
export const CURATED_ACCENT_SWATCHES: readonly AccentSwatchDefinition[] = LIGHT_ACCENT_SWATCHES;

export function getCuratedAccentSwatches(isDark: boolean): readonly AccentSwatchDefinition[] {
  return isDark ? DARK_ACCENT_SWATCHES : LIGHT_ACCENT_SWATCHES;
}

export const THEME_STUDIO_TEMPLATES: readonly ThemeTemplatePreset[] = [
  {
    id: 'atelier-ivory',
    name: 'Atelier Ivory',
    vibe: 'Editorial Light',
    category: 'editorial',
    desc: 'Kertas gading hangat, serif majalah, kartu besar berbingkai 4:5 rata tengah, dan sampul tinggi.',
    config: {
      template_id: 'atelier-ivory',
      palette: 'atelier',
      accent_color: '',
      font_pairing: 'editorial',
      surface_style: 'hairline',
      hero_layout: 'centered',
      card_ratio: 'portrait',
      card_density: 'standard',
      card_size: 'large',
      card_image_fit: 'framed',
      card_text_align: 'center',
      card_motion: 'lift',
      card_cta_style: 'full',
      cover_ratio: 'tall',
      about_layout: 'editorial',
      canvas_bg: 'grain',
    },
  },
  {
    id: 'maison-monochrome',
    name: 'Maison Monochrome',
    vibe: 'High Fashion',
    category: 'editorial',
    desc: 'Hitam-putih tegas ala rumah mode dengan galeri poster 2:3 lapang, teks tengah, dan tanpa tombol.',
    config: {
      template_id: 'maison-monochrome',
      palette: 'monochrome',
      accent_color: '',
      font_pairing: 'swiss',
      surface_style: 'sharp',
      hero_layout: 'centered',
      card_ratio: 'tall',
      card_density: 'clean',
      card_size: 'large',
      grid_gap: 'airy',
      card_text_align: 'center',
      card_motion: 'zoom',
      badge_style: 'minimal',
      card_cta_style: 'hidden',
      cover_ratio: 'tall',
      about_layout: 'editorial',
      canvas_bg: 'solid',
    },
  },
  {
    id: 'rose-boutique',
    name: 'Rose Boutique',
    vibe: 'Beauty & Florist',
    category: 'editorial',
    desc: 'Kanvas porselen blush lembut, kartu lengkung berbingkai 4:5 rata tengah, dan ikon panah ringkas.',
    config: {
      template_id: 'rose-boutique',
      palette: 'pastel',
      accent_color: '',
      font_pairing: 'classic',
      surface_style: 'elevated',
      hero_layout: 'centered',
      card_ratio: 'portrait',
      card_density: 'clean',
      card_image_fit: 'framed',
      card_radius: 'rounded',
      card_text_align: 'center',
      card_motion: 'lift',
      card_cta_style: 'icon',
      about_layout: 'showcase',
      canvas_bg: 'ambient',
    },
  },
  {
    id: 'roastery-reserve',
    name: 'Roastery Reserve',
    vibe: 'Kopi & Bakery',
    category: 'culinary',
    desc: 'Hijau kedai kopi di atas kertas gading dengan daftar menu horizontal rapi, badge tinta, dan tombol penuh.',
    config: {
      template_id: 'roastery-reserve',
      palette: 'atelier',
      accent_color: '#006241',
      font_pairing: 'classic',
      surface_style: 'elevated',
      hero_layout: 'split',
      card_ratio: 'square',
      card_density: 'detailed',
      card_orientation: 'horizontal',
      badge_style: 'ink',
      card_cta_style: 'full',
      cover_ratio: 'slim',
      about_layout: 'showcase',
      canvas_bg: 'grain',
    },
  },
  {
    id: 'matcha-botanical',
    name: 'Matcha Botanical',
    vibe: 'Organik & Botani',
    category: 'culinary',
    desc: 'Hijau sage & batu kapur lembut dengan kartu berbingkai galeri lapang, fokus foto, dan badge minimalis.',
    config: {
      template_id: 'matcha-botanical',
      palette: 'sage',
      accent_color: '',
      font_pairing: 'artisanal',
      surface_style: 'elevated',
      hero_layout: 'centered',
      card_ratio: 'portrait',
      card_density: 'standard',
      card_image_fit: 'framed',
      grid_gap: 'airy',
      card_motion: 'zoom',
      badge_style: 'minimal',
      about_layout: 'showcase',
      canvas_bg: 'organic',
    },
  },
  {
    id: 'artisanal-cream',
    name: 'Warm Artisanal',
    vibe: 'Kuliner & Kriya',
    category: 'culinary',
    desc: 'Kertas hangat berpadu aksen terakota, badge stempel cetak, detail lengkap, dan tombol aksi penuh.',
    config: {
      template_id: 'artisanal-cream',
      palette: 'atelier',
      accent_color: '#9a431d',
      font_pairing: 'artisanal',
      surface_style: 'hairline',
      hero_layout: 'split',
      card_ratio: 'square',
      card_density: 'detailed',
      badge_style: 'stamp',
      card_cta_style: 'full',
      about_layout: 'bento',
      canvas_bg: 'grain',
    },
  },
  {
    id: 'catavor-default',
    name: 'Catavor Classic',
    vibe: 'Clean Platform',
    category: 'minimal',
    desc: 'Tampilan standar biru-putih Catavor yang familiar, cepat, dan informatif untuk berbagai kategori.',
    config: {
      template_id: 'catavor-default',
      palette: 'navy',
      accent_color: '',
      font_pairing: 'modern',
      surface_style: 'default',
      hero_layout: 'split',
      card_ratio: 'square',
      card_density: 'standard',
      about_layout: 'bento',
      canvas_bg: 'solid',
    },
  },
  {
    id: 'coral-showcase',
    name: 'Coral Showcase',
    vibe: 'Lifestyle & Travel',
    category: 'minimal',
    desc: 'Kartu showcase layar lebar 16:9 (1 kolom di HP), sudut lengkung, fokus foto zoom, dan aksen koral.',
    config: {
      template_id: 'coral-showcase',
      palette: 'navy',
      accent_color: '#b01038',
      font_pairing: 'modern',
      surface_style: 'elevated',
      hero_layout: 'compact',
      card_ratio: 'wide',
      card_density: 'clean',
      card_size: 'showcase',
      mobile_columns: '1',
      card_radius: 'rounded',
      card_motion: 'zoom',
      card_cta_style: 'icon',
      cover_ratio: 'tall',
      about_layout: 'showcase',
      canvas_bg: 'solid',
    },
  },
  {
    id: 'linear-precision',
    name: 'Linear Precision',
    vibe: 'Dark Tech Studio',
    category: 'dark',
    desc: 'Kanvas gelap presisi dengan grid ringkas rapat 16:9, gerak tenang statis, badge minimalis, dan sampul tipis.',
    config: {
      template_id: 'linear-precision',
      palette: 'nordic',
      accent_color: '#9aa4ff',
      font_pairing: 'swiss',
      surface_style: 'hairline',
      hero_layout: 'compact',
      card_ratio: 'wide',
      card_density: 'standard',
      card_size: 'compact',
      grid_gap: 'tight',
      card_motion: 'none',
      badge_style: 'minimal',
      card_cta_style: 'icon',
      cover_ratio: 'slim',
      about_layout: 'compact',
      canvas_bg: 'dots',
    },
  },
  {
    id: 'oxblood-velvet',
    name: 'Oxblood Velvet',
    vibe: 'Dark Art-House',
    category: 'dark',
    desc: 'Beludru plum gelap, galeri poster 2:3 besar berbingkai rata tengah, zoom foto, dan sampul tinggi.',
    config: {
      template_id: 'oxblood-velvet',
      palette: 'velvet',
      accent_color: '',
      font_pairing: 'editorial',
      surface_style: 'hairline',
      hero_layout: 'centered',
      card_ratio: 'tall',
      card_density: 'clean',
      card_size: 'large',
      card_image_fit: 'framed',
      card_text_align: 'center',
      card_motion: 'zoom',
      card_cta_style: 'hidden',
      cover_ratio: 'tall',
      about_layout: 'editorial',
      canvas_bg: 'ambient',
    },
  },
  {
    id: 'studio-noir',
    name: 'Obsidian Studio',
    vibe: 'Carbon & Luxury',
    category: 'dark',
    desc: 'Karbon gelap murni dengan aksen sampanye, kartu kaca besar 4:3 lapang, dan ikon panah elegan.',
    config: {
      template_id: 'studio-noir',
      palette: 'obsidian',
      accent_color: '',
      font_pairing: 'studio',
      surface_style: 'glass',
      hero_layout: 'split',
      card_ratio: 'landscape',
      card_density: 'standard',
      card_size: 'large',
      grid_gap: 'airy',
      card_motion: 'lift',
      badge_style: 'minimal',
      card_cta_style: 'icon',
      about_layout: 'showcase',
      canvas_bg: 'ambient',
    },
  },
  {
    id: 'crayon-playhouse',
    name: 'Krayon Penuh Warna',
    vibe: 'Ceria & Interaktif',
    category: 'artistic',
    desc: 'Kanvas kertas gambar hangat dengan bingkai krayon 4 warna, animasi pantul pegas, dan tombol penuh.',
    config: {
      template_id: 'crayon-playhouse',
      palette: 'crayon',
      accent_color: '',
      font_pairing: 'playful',
      surface_style: 'crayon',
      hero_layout: 'centered',
      card_ratio: 'square',
      card_density: 'standard',
      card_motion: 'playful',
      badge_style: 'pill',
      card_cta_style: 'full',
      about_layout: 'showcase',
      canvas_bg: 'crayon-strokes',
    },
  },
  {
    id: 'sketch-wireframe',
    name: 'Sketsa Garis Tangan',
    vibe: 'Hand-Drawn & Doodle',
    category: 'artistic',
    desc: 'Buku sketsa kertas katun dengan foto berbingkai galeri, garis tangan organik, dan ikon ringkas.',
    config: {
      template_id: 'sketch-wireframe',
      palette: 'sketchbook',
      accent_color: '',
      font_pairing: 'sketch',
      surface_style: 'sketch',
      hero_layout: 'split',
      card_ratio: 'portrait',
      card_density: 'standard',
      card_image_fit: 'framed',
      card_cta_style: 'icon',
      about_layout: 'bento',
      canvas_bg: 'doodle',
    },
  },
  {
    id: 'blueprint-wireframe',
    name: 'Studio Wireframe',
    vibe: 'Drafting & Arsitektur',
    category: 'artistic',
    desc: 'Kertas grafik milimeter dengan grid ringkas 16:9, badge tinta tegas, detail presisi, dan sampul tipis.',
    config: {
      template_id: 'blueprint-wireframe',
      palette: 'sketchbook',
      accent_color: '#18181b',
      font_pairing: 'studio',
      surface_style: 'sketch',
      hero_layout: 'compact',
      card_ratio: 'wide',
      card_density: 'detailed',
      card_size: 'compact',
      grid_gap: 'tight',
      badge_style: 'ink',
      cover_ratio: 'slim',
      about_layout: 'compact',
      canvas_bg: 'notebook',
    },
  },
  {
    id: 'chalkboard-doodle',
    name: 'Papan Tulis Kapur',
    vibe: 'Dark Chalk & Doodle',
    category: 'artistic',
    desc: 'Papan tulis kapur gelap ala kedai kopi dengan kartu menu horizontal, badge tinta, dan coretan doodle.',
    config: {
      template_id: 'chalkboard-doodle',
      palette: 'chalkboard',
      accent_color: '',
      font_pairing: 'sketch',
      surface_style: 'sketch',
      hero_layout: 'centered',
      card_ratio: 'square',
      card_density: 'standard',
      card_orientation: 'horizontal',
      badge_style: 'ink',
      card_cta_style: 'icon',
      about_layout: 'editorial',
      canvas_bg: 'doodle',
    },
  },
  {
    id: 'ink-monochrome-sketch',
    name: 'Sketsa Hitam Putih',
    vibe: 'Monokrom & Doodle',
    category: 'artistic',
    desc: 'Hitam-putih murni ala buku komik indie dengan bayangan offset tegas, teks rata tengah, dan badge tinta.',
    config: {
      template_id: 'ink-monochrome-sketch',
      palette: 'monochrome',
      accent_color: '',
      font_pairing: 'sketch',
      surface_style: 'sketch',
      hero_layout: 'centered',
      card_ratio: 'square',
      card_density: 'standard',
      card_elevation: 'offset',
      card_text_align: 'center',
      badge_style: 'ink',
      about_layout: 'editorial',
      canvas_bg: 'doodle',
    },
  },
  {
    id: 'noir-monochrome-zine',
    name: 'Zine Hitam Pekat',
    vibe: 'Dark Monochrome',
    category: 'artistic',
    desc: 'Hitam-putih terbalik dengan poster potret 2:3 rapat, fokus zoom foto, dan galeri bersih tanpa tombol.',
    config: {
      template_id: 'noir-monochrome-zine',
      palette: 'noir-ink',
      accent_color: '',
      font_pairing: 'sketch',
      surface_style: 'sketch',
      hero_layout: 'split',
      card_ratio: 'tall',
      card_density: 'clean',
      grid_gap: 'tight',
      card_motion: 'zoom',
      card_cta_style: 'hidden',
      about_layout: 'showcase',
      canvas_bg: 'doodle',
    },
  },
  {
    id: 'cyanotype-blueprint',
    name: 'Cetak Biru Arsitek',
    vibe: 'Blueprint & Grid',
    category: 'artistic',
    desc: 'Kanvas cetak biru Prussian pekat dengan foto utuh tanpa potong, grid teknis, dan sampul tipis.',
    config: {
      template_id: 'cyanotype-blueprint',
      palette: 'blueprint',
      accent_color: '',
      font_pairing: 'studio',
      surface_style: 'sketch',
      hero_layout: 'split',
      card_ratio: 'landscape',
      card_density: 'detailed',
      card_image_fit: 'contain',
      card_cta_style: 'icon',
      cover_ratio: 'slim',
      about_layout: 'bento',
      canvas_bg: 'notebook',
    },
  },
  {
    id: 'butter-crayon-studio',
    name: 'Krayon Mentega & Biru',
    vibe: 'Playful Pastel',
    category: 'artistic',
    desc: 'Kertas kuning mentega dengan sudut organik, gerak pantul kreatif, tombol penuh, dan aksen biru kobalt.',
    config: {
      template_id: 'butter-crayon-studio',
      palette: 'sunny',
      accent_color: '',
      font_pairing: 'playful',
      surface_style: 'crayon',
      hero_layout: 'split',
      card_ratio: 'portrait',
      card_density: 'standard',
      card_radius: 'organic',
      card_motion: 'playful',
      card_cta_style: 'full',
      about_layout: 'bento',
      canvas_bg: 'crayon-strokes',
    },
  },
  {
    id: 'risograph-press-zine',
    name: 'Stempel Risograph',
    vibe: 'Monokrom & Stempel',
    category: 'artistic',
    desc: 'Kertas cetak monokrom bertinta merah risograph, badge stempel miring, dan tombol ink-press penuh.',
    config: {
      template_id: 'risograph-press-zine',
      palette: 'monochrome',
      accent_color: '#9f152a',
      font_pairing: 'studio',
      surface_style: 'risograph',
      hero_layout: 'split',
      card_ratio: 'portrait',
      card_density: 'standard',
      card_motion: 'lift',
      badge_style: 'stamp',
      card_cta_style: 'full',
      about_layout: 'editorial',
      canvas_bg: 'grain',
    },
  },
  {
    id: 'notebook-index-studio',
    name: 'Buku Catatan Indeks',
    vibe: 'Tab Indeks & Grid',
    category: 'artistic',
    desc: 'Kertas grid milimeter dengan foto berbingkai galeri, tab indeks catatan, dan tombol binder penuh.',
    config: {
      template_id: 'notebook-index-studio',
      palette: 'sketchbook',
      accent_color: '#0f6069',
      font_pairing: 'sketch',
      surface_style: 'notebook-tab',
      hero_layout: 'centered',
      card_ratio: 'square',
      card_density: 'detailed',
      card_image_fit: 'framed',
      card_cta_style: 'full',
      about_layout: 'bento',
      canvas_bg: 'notebook',
    },
  },
  {
    id: 'kraft-archive-parcel',
    name: 'Paket Kertas Kraft',
    vibe: 'Kertas Kardus & Tab',
    category: 'artistic',
    desc: 'Kertas kraft kemasan berbingkai polaroid, badge stempel karet, dan bayangan offset karat hangat.',
    config: {
      template_id: 'kraft-archive-parcel',
      palette: 'kraft',
      accent_color: '',
      font_pairing: 'sketch',
      surface_style: 'notebook-tab',
      hero_layout: 'split',
      card_ratio: 'square',
      card_density: 'standard',
      card_image_fit: 'framed',
      card_elevation: 'offset',
      badge_style: 'stamp',
      about_layout: 'bento',
      canvas_bg: 'grain',
    },
  },
  {
    id: 'risograph-pink-blue',
    name: 'Cetak Riso Pink-Biru',
    vibe: 'Duotone Riso Jepang',
    category: 'artistic',
    desc: 'Poster cetak risograph 2:3 duotone magenta-kobalt rata tengah dengan stempel miring dan gerak pantul.',
    config: {
      template_id: 'risograph-pink-blue',
      palette: 'risograph',
      accent_color: '#a81054',
      font_pairing: 'studio',
      surface_style: 'risograph',
      hero_layout: 'centered',
      card_ratio: 'tall',
      card_density: 'standard',
      card_text_align: 'center',
      card_motion: 'playful',
      badge_style: 'stamp',
      about_layout: 'editorial',
      canvas_bg: 'dots',
    },
  },
  {
    id: 'sepia-darkroom-archive',
    name: 'Arsip Sepia Antik',
    vibe: 'Dark Sepia & Stempel',
    category: 'artistic',
    desc: 'Kamar gelap arsip cokelat espresso berbingkai galeri, teks rata tengah, gerak tenang, dan sampul tinggi.',
    config: {
      template_id: 'sepia-darkroom-archive',
      palette: 'sepia',
      accent_color: '',
      font_pairing: 'editorial',
      surface_style: 'risograph',
      hero_layout: 'split',
      card_ratio: 'portrait',
      card_density: 'clean',
      card_image_fit: 'framed',
      card_text_align: 'center',
      card_motion: 'none',
      badge_style: 'minimal',
      card_cta_style: 'hidden',
      cover_ratio: 'tall',
      about_layout: 'editorial',
      canvas_bg: 'grain',
    },
  },
] as const;

const LEGACY_PALETTE_MIGRATION: Record<string, PublicPaletteId> = {
  cream: 'atelier',
  ocean: 'nordic',
  emerald: 'nordic',
  cyberpunk: 'velvet',
  dark: 'obsidian',
};

const VALID_PALETTES = new Set<string>(PUBLIC_PALETTES.map((p) => p.id));
const VALID_FONTS = new Set<string>(FONT_PAIRINGS.map((f) => f.id));
const VALID_SURFACES = new Set<string>(SURFACE_STYLES.map((s) => s.id));
const VALID_HEROES = new Set<string>(HERO_LAYOUTS.map((h) => h.id));
const VALID_RATIOS = new Set<string>(CARD_RATIOS.map((r) => r.id));
const VALID_DENSITIES = new Set<string>(CARD_DENSITIES.map((d) => d.id));
const VALID_CARD_SIZES = new Set<string>(CARD_SIZES.map((s) => s.id));
const VALID_MOBILE_COLUMNS = new Set<string>(MOBILE_COLUMN_PRESETS.map((m) => m.id));
const VALID_CARD_ORIENTATIONS = new Set<string>(CARD_ORIENTATIONS.map((o) => o.id));
const VALID_CARD_IMAGE_FITS = new Set<string>(CARD_IMAGE_FITS.map((f) => f.id));
const VALID_CARD_RADII = new Set<string>(CARD_RADIUS_PRESETS.map((r) => r.id));
const VALID_CARD_ELEVATIONS = new Set<string>(CARD_ELEVATION_PRESETS.map((e) => e.id));
const VALID_GRID_GAPS = new Set<string>(GRID_GAP_PRESETS.map((g) => g.id));
const VALID_CARD_TEXT_ALIGNS = new Set<string>(CARD_TEXT_ALIGN_PRESETS.map((a) => a.id));
const VALID_CARD_MOTIONS = new Set<string>(CARD_MOTION_PRESETS.map((m) => m.id));
const VALID_BADGE_STYLES = new Set<string>(BADGE_STYLE_PRESETS.map((b) => b.id));
const VALID_CARD_CTA_STYLES = new Set<string>(CARD_CTA_STYLE_PRESETS.map((c) => c.id));
const VALID_COVER_RATIOS = new Set<string>(COVER_RATIO_PRESETS.map((r) => r.id));
const VALID_ABOUT_LAYOUTS = new Set<string>(ABOUT_LAYOUTS.map((a) => a.id));
const VALID_CANVAS_BGS = new Set<string>(CANVAS_BG_PRESETS.map((c) => c.id));
const VALID_CANVAS_INTENSITIES = new Set<string>(CANVAS_INTENSITY_PRESETS.map((i) => i.id));
const VALID_DETAIL_SURFACES = new Set<string>(DETAIL_SURFACE_PRESETS.map((d) => d.id));
const VALID_ACCENT_ORNAMENTS = new Set<string>(ACCENT_ORNAMENT_PRESETS.map((o) => o.id));
const STRICT_HEX_RE = /^#[0-9a-fA-F]{6}$/;
const TEMPLATE_ID_RE = /^[a-z0-9-]{1,40}$/;

export function sanitizePaletteId(raw?: string | null): PublicPaletteId {
  const clean = String(raw || '').trim().toLowerCase();
  if (VALID_PALETTES.has(clean)) return clean as PublicPaletteId;
  if (clean in LEGACY_PALETTE_MIGRATION) return LEGACY_PALETTE_MIGRATION[clean];
  return 'navy';
}

export function defaultStorefrontThemeConfig(paletteRaw?: string | null): StorefrontThemeConfig {
  const base = defaultStorefrontThemeConfigBase(paletteRaw);
  return {
    ...base,
    card_size: base.card_size || 'standard',
    card_custom_width: sanitizeCardCustomWidth(base.card_custom_width),
    card_custom_ratio: sanitizeCardCustomRatio(base.card_custom_ratio),
    mobile_columns: base.mobile_columns || '2',
    card_orientation: base.card_orientation || 'vertical',
    card_image_fit: base.card_image_fit || 'contain',
    card_radius: base.card_radius || 'auto',
    card_elevation: base.card_elevation || 'auto',
    grid_gap: base.grid_gap || 'standard',
    card_text_align: base.card_text_align || 'left',
    card_motion: base.card_motion || 'auto',
    badge_style: base.badge_style || 'auto',
    card_cta_style: base.card_cta_style || 'auto',
    cover_ratio: base.cover_ratio || 'standard',
    canvas_intensity: base.canvas_intensity || 'balanced',
    accent_ornament: base.accent_ornament || 'auto',
    detail_surface: base.detail_surface || 'auto',
  };
}

function defaultStorefrontThemeConfigBase(paletteRaw?: string | null): StorefrontThemeConfig {
  const palette = sanitizePaletteId(paletteRaw);
  if (palette === 'atelier' || palette === 'velvet') {
    return {
      template_id: palette === 'atelier' ? 'atelier-ivory' : 'oxblood-velvet',
      palette,
      accent_color: '',
      font_pairing: 'editorial',
      surface_style: 'hairline',
      hero_layout: 'split',
      card_ratio: 'square',
      card_density: 'standard',
      about_layout: 'editorial',
      canvas_bg: 'ambient',
    };
  }
  if (palette === 'crayon') {
    return {
      template_id: 'crayon-playhouse',
      palette,
      accent_color: '',
      font_pairing: 'playful',
      surface_style: 'crayon',
      hero_layout: 'centered',
      card_ratio: 'square',
      card_density: 'standard',
      about_layout: 'showcase',
      canvas_bg: 'crayon-strokes',
    };
  }
  if (palette === 'sketchbook' || palette === 'chalkboard') {
    return {
      template_id: palette === 'sketchbook' ? 'sketch-wireframe' : 'chalkboard-doodle',
      palette,
      accent_color: '',
      font_pairing: 'sketch',
      surface_style: 'sketch',
      hero_layout: palette === 'sketchbook' ? 'split' : 'centered',
      card_ratio: palette === 'sketchbook' ? 'portrait' : 'square',
      card_density: 'standard',
      about_layout: palette === 'sketchbook' ? 'bento' : 'editorial',
      canvas_bg: 'doodle',
    };
  }
  if (palette === 'monochrome') {
    return {
      template_id: 'ink-monochrome-sketch',
      palette,
      accent_color: '',
      font_pairing: 'sketch',
      surface_style: 'sketch',
      hero_layout: 'centered',
      card_ratio: 'square',
      card_density: 'standard',
      about_layout: 'editorial',
      canvas_bg: 'doodle',
    };
  }
  if (palette === 'noir-ink') {
    return {
      template_id: 'noir-monochrome-zine',
      palette,
      accent_color: '',
      font_pairing: 'sketch',
      surface_style: 'sketch',
      hero_layout: 'split',
      card_ratio: 'portrait',
      card_density: 'clean',
      about_layout: 'showcase',
      canvas_bg: 'doodle',
    };
  }
  if (palette === 'blueprint') {
    return {
      template_id: 'cyanotype-blueprint',
      palette,
      accent_color: '',
      font_pairing: 'studio',
      surface_style: 'sketch',
      hero_layout: 'split',
      card_ratio: 'landscape',
      card_density: 'detailed',
      about_layout: 'bento',
      canvas_bg: 'notebook',
    };
  }
  if (palette === 'sunny') {
    return {
      template_id: 'butter-crayon-studio',
      palette,
      accent_color: '',
      font_pairing: 'playful',
      surface_style: 'crayon',
      hero_layout: 'split',
      card_ratio: 'portrait',
      card_density: 'standard',
      about_layout: 'bento',
      canvas_bg: 'crayon-strokes',
    };
  }
  if (palette === 'kraft') {
    return {
      template_id: 'kraft-archive-parcel',
      palette,
      accent_color: '',
      font_pairing: 'sketch',
      surface_style: 'notebook-tab',
      hero_layout: 'split',
      card_ratio: 'square',
      card_density: 'standard',
      about_layout: 'bento',
      canvas_bg: 'grain',
    };
  }
  if (palette === 'risograph') {
    return {
      template_id: 'risograph-pink-blue',
      palette,
      accent_color: '#a81054',
      font_pairing: 'studio',
      surface_style: 'risograph',
      hero_layout: 'centered',
      card_ratio: 'portrait',
      card_density: 'standard',
      about_layout: 'editorial',
      canvas_bg: 'dots',
    };
  }
  if (palette === 'sepia') {
    return {
      template_id: 'sepia-darkroom-archive',
      palette,
      accent_color: '',
      font_pairing: 'editorial',
      surface_style: 'risograph',
      hero_layout: 'split',
      card_ratio: 'portrait',
      card_density: 'clean',
      about_layout: 'editorial',
      canvas_bg: 'grain',
    };
  }
  return {
    template_id: palette === 'navy' ? 'catavor-default' : '',
    palette,
    accent_color: '',
    font_pairing: 'modern',
    surface_style: 'default',
    hero_layout: 'split',
    card_ratio: 'square',
    card_density: 'standard',
    about_layout: 'bento',
    canvas_bg: 'solid',
  };
}

export function normalizeStorefrontThemeConfig(
  raw: unknown,
  fallbackPalette?: string | null,
): StorefrontThemeConfig {
  let obj: Record<string, unknown> | null = null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed && trimmed !== 'null') {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          obj = parsed as Record<string, unknown>;
        }
      } catch {
        obj = null;
      }
    }
  } else if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    obj = raw as Record<string, unknown>;
  }

  const candidatePalette =
    obj && typeof obj.palette === 'string' && obj.palette.trim()
      ? obj.palette
      : fallbackPalette;
  const defaults = defaultStorefrontThemeConfig(candidatePalette);
  if (!obj) return defaults;

  const rawTemplate = typeof obj.template_id === 'string' ? obj.template_id.trim().toLowerCase() : '';
  const rawAccent = typeof obj.accent_color === 'string' ? obj.accent_color.trim().toLowerCase() : '';
  const rawFont = typeof obj.font_pairing === 'string' ? obj.font_pairing.trim().toLowerCase() : '';
  const rawSurface = typeof obj.surface_style === 'string' ? obj.surface_style.trim().toLowerCase() : '';
  const rawHero = typeof obj.hero_layout === 'string' ? obj.hero_layout.trim().toLowerCase() : '';
  const rawRatio = typeof obj.card_ratio === 'string' ? obj.card_ratio.trim().toLowerCase() : '';
  const rawDensity = typeof obj.card_density === 'string' ? obj.card_density.trim().toLowerCase() : '';
  const rawCardSize = typeof obj.card_size === 'string' ? obj.card_size.trim().toLowerCase() : '';
  const rawMobileColumns =
    typeof obj.mobile_columns === 'string'
      ? obj.mobile_columns.trim()
      : typeof obj.mobile_columns === 'number'
        ? String(obj.mobile_columns)
        : '';
  const rawCardOrientation =
    typeof obj.card_orientation === 'string' ? obj.card_orientation.trim().toLowerCase() : '';
  const rawCardImageFit =
    typeof obj.card_image_fit === 'string' ? obj.card_image_fit.trim().toLowerCase() : '';
  const rawCardRadius = typeof obj.card_radius === 'string' ? obj.card_radius.trim().toLowerCase() : '';
  const rawCardElevation =
    typeof obj.card_elevation === 'string' ? obj.card_elevation.trim().toLowerCase() : '';
  const rawGridGap = typeof obj.grid_gap === 'string' ? obj.grid_gap.trim().toLowerCase() : '';
  const rawCardTextAlign =
    typeof obj.card_text_align === 'string' ? obj.card_text_align.trim().toLowerCase() : '';
  const rawCardMotion = typeof obj.card_motion === 'string' ? obj.card_motion.trim().toLowerCase() : '';
  const rawBadgeStyle = typeof obj.badge_style === 'string' ? obj.badge_style.trim().toLowerCase() : '';
  const rawCardCtaStyle = typeof obj.card_cta_style === 'string' ? obj.card_cta_style.trim().toLowerCase() : '';
  const rawCoverRatio = typeof obj.cover_ratio === 'string' ? obj.cover_ratio.trim().toLowerCase() : '';
  const rawAboutLayout = typeof obj.about_layout === 'string' ? obj.about_layout.trim().toLowerCase() : '';
  const rawCanvasBg = typeof obj.canvas_bg === 'string' ? obj.canvas_bg.trim().toLowerCase() : '';
  const rawCanvasIntensity =
    typeof obj.canvas_intensity === 'string' ? obj.canvas_intensity.trim().toLowerCase() : '';
  const rawAccentOrnament =
    typeof obj.accent_ornament === 'string' ? obj.accent_ornament.trim().toLowerCase() : '';
  const rawDetailSurface =
    typeof obj.detail_surface === 'string' ? obj.detail_surface.trim().toLowerCase() : '';

  return {
    template_id: TEMPLATE_ID_RE.test(rawTemplate) ? rawTemplate : '',
    palette: defaults.palette,
    accent_color: STRICT_HEX_RE.test(rawAccent) ? rawAccent : '',
    font_pairing: VALID_FONTS.has(rawFont) ? (rawFont as FontPairingId) : defaults.font_pairing,
    surface_style: VALID_SURFACES.has(rawSurface) ? (rawSurface as SurfaceStyleId) : defaults.surface_style,
    hero_layout: VALID_HEROES.has(rawHero) ? (rawHero as HeroLayoutId) : defaults.hero_layout,
    card_ratio: VALID_RATIOS.has(rawRatio) ? (rawRatio as CardRatioId) : defaults.card_ratio,
    card_density: VALID_DENSITIES.has(rawDensity) ? (rawDensity as CardDensityId) : defaults.card_density,
    card_size: VALID_CARD_SIZES.has(rawCardSize) ? (rawCardSize as CardSizeId) : defaults.card_size || 'standard',
    card_custom_width: sanitizeCardCustomWidth(obj.card_custom_width),
    card_custom_ratio: sanitizeCardCustomRatio(obj.card_custom_ratio),
    mobile_columns: VALID_MOBILE_COLUMNS.has(rawMobileColumns)
      ? (rawMobileColumns as MobileColumnsId)
      : defaults.mobile_columns || '2',
    card_orientation: VALID_CARD_ORIENTATIONS.has(rawCardOrientation)
      ? (rawCardOrientation as CardOrientationId)
      : defaults.card_orientation || 'vertical',
    card_image_fit: VALID_CARD_IMAGE_FITS.has(rawCardImageFit)
      ? (rawCardImageFit as CardImageFitId)
      : defaults.card_image_fit || 'contain',
    card_radius: VALID_CARD_RADII.has(rawCardRadius)
      ? (rawCardRadius as CardRadiusId)
      : defaults.card_radius || 'auto',
    card_elevation: VALID_CARD_ELEVATIONS.has(rawCardElevation)
      ? (rawCardElevation as CardElevationId)
      : defaults.card_elevation || 'auto',
    grid_gap: VALID_GRID_GAPS.has(rawGridGap) ? (rawGridGap as GridGapId) : defaults.grid_gap || 'standard',
    card_text_align: VALID_CARD_TEXT_ALIGNS.has(rawCardTextAlign)
      ? (rawCardTextAlign as CardTextAlignId)
      : defaults.card_text_align || 'left',
    card_motion: VALID_CARD_MOTIONS.has(rawCardMotion)
      ? (rawCardMotion as CardMotionId)
      : defaults.card_motion || 'auto',
    badge_style: VALID_BADGE_STYLES.has(rawBadgeStyle)
      ? (rawBadgeStyle as BadgeStyleId)
      : defaults.badge_style || 'auto',
    card_cta_style: VALID_CARD_CTA_STYLES.has(rawCardCtaStyle)
      ? (rawCardCtaStyle as CardCTAStyleId)
      : defaults.card_cta_style || 'auto',
    cover_ratio: VALID_COVER_RATIOS.has(rawCoverRatio)
      ? (rawCoverRatio as CoverRatioId)
      : defaults.cover_ratio || 'standard',
    about_layout: VALID_ABOUT_LAYOUTS.has(rawAboutLayout) ? (rawAboutLayout as AboutLayoutId) : defaults.about_layout,
    canvas_bg: VALID_CANVAS_BGS.has(rawCanvasBg) ? (rawCanvasBg as CanvasBgId) : defaults.canvas_bg,
    canvas_intensity: VALID_CANVAS_INTENSITIES.has(rawCanvasIntensity)
      ? (rawCanvasIntensity as CanvasIntensityId)
      : defaults.canvas_intensity || 'balanced',
    accent_ornament: VALID_ACCENT_ORNAMENTS.has(rawAccentOrnament)
      ? (rawAccentOrnament as AccentOrnamentId)
      : defaults.accent_ornament || 'auto',
    detail_surface: VALID_DETAIL_SURFACES.has(rawDetailSurface)
      ? (rawDetailSurface as DetailSurfaceId)
      : defaults.detail_surface || 'auto',
  };
}

// ============================================================================
// WCAG 2.1 AA/AAA Mathematical Color Calibration Engine
// ============================================================================

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((c) => c.toString(16).padStart(2, '0'))
      .join('')
  );
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function mixRgb(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = l * 255;
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number): number => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [hue2rgb(h + 1 / 3) * 255, hue2rgb(h) * 255, hue2rgb(h - 1 / 3) * 255];
}

/**
 * Takes an arbitrary user-picked hex accent color and guarantees:
 * 1) Contrast of `--primary` as text/icon against `--bg-card`, `--bg-deep`, AND
 *    tinted `--primary-glow` pill badges >= 4.5:1 (WCAG AA) using HSL lightness
 *    calibration so chroma stays vibrant instead of washing out to chalky grey.
 * 2) Contrast of `--on-primary` text on `--primary` & `--primary-hover` >= 4.5:1 (WCAG AA).
 * 3) Auto-derived tonal sub-accent ramp (`primaryHover`, `primaryGlow`, `primarySoft`, `primaryStrong`).
 */
export function resolveAccessibleAccent(
  rawHex: string,
  paletteId: PublicPaletteId,
): AccessibleAccentResolution | null {
  const clean = String(rawHex || '').trim().toLowerCase();
  if (!STRICT_HEX_RE.test(clean)) return null;

  const palette = PALETTE_MAP[paletteId] || PALETTE_MAP.navy;
  const glowAlpha = palette.isDark ? 0.16 : 0.10;
  const softAlpha = palette.isDark ? 0.11 : 0.06;
  // Conservative tint check (0.15/0.18) covers both 10% pills on bgCard and slightly
  // deeper tinted badges sitting on bgDeep / header surfaces.
  const badgeBlendAlpha = palette.isDark ? 0.18 : 0.15;
  const bgCardRgb = hexToRgb(palette.bgCard);
  const bgDeepRgb = hexToRgb(palette.bgDeep);

  const minSurfaceContrast = (hex: string): number => {
    const fgRgb = hexToRgb(hex);
    const tintedCard = mixRgb(bgCardRgb, fgRgb, badgeBlendAlpha);
    const tintedDeep = mixRgb(bgDeepRgb, fgRgb, badgeBlendAlpha);
    const tintedCardHex = rgbToHex(tintedCard[0], tintedCard[1], tintedCard[2]);
    const tintedDeepHex = rgbToHex(tintedDeep[0], tintedDeep[1], tintedDeep[2]);
    return Math.min(
      getContrastRatio(hex, palette.bgCard),
      getContrastRatio(hex, palette.bgDeep),
      getContrastRatio(hex, tintedCardHex),
      getContrastRatio(hex, tintedDeepHex),
    );
  };

  let candidate = clean;
  let adjusted = false;

  // Step 1: HSL lightness calibration preserving hue & healthy saturation (>= 4.6:1)
  if (minSurfaceContrast(candidate) < 4.6) {
    adjusted = true;
    const baseRgb = hexToRgb(candidate);
    const [h, s, l0] = rgbToHsl(baseRgb[0], baseRgb[1], baseRgb[2]);
    const targetS = palette.isDark
      ? Math.min(s, s > 0.1 ? Math.min(0.78, Math.max(s * 0.92, Math.min(s, 0.58))) : s)
      : Math.min(s, 0.85);
    const targetL = palette.isDark ? 0.94 : 0.12;
    let calibrated = false;

    for (let step = 1; step <= 48; step++) {
      const t = step / 48;
      const nextL = l0 + (targetL - l0) * t;
      const nextS = s + (targetS - s) * Math.min(1, t * 0.7);
      const [nr, ng, nb] = hslToRgb(h, nextS, nextL);
      const nextHex = rgbToHex(nr, ng, nb);
      if (minSurfaceContrast(nextHex) >= 4.7) {
        candidate = nextHex;
        calibrated = true;
        break;
      }
    }

    if (!calibrated) {
      const fallbackTarget: [number, number, number] = palette.isDark ? [250, 250, 250] : [17, 17, 17];
      for (let step = 1; step <= 32; step++) {
        const mixed = mixRgb(baseRgb, fallbackTarget, step / 32);
        const nextHex = rgbToHex(mixed[0], mixed[1], mixed[2]);
        if (minSurfaceContrast(nextHex) >= 4.7) {
          candidate = nextHex;
          break;
        }
      }
    }
  }

  // Step 2: Pick optimal high-contrast --on-primary ink (#ffffff vs deep dark ink)
  const lightInk = '#ffffff';
  const darkInk = palette.isDark ? '#120b0f' : '#111111';
  const ratioLight = getContrastRatio(lightInk, candidate);
  const ratioDark = getContrastRatio(darkInk, candidate);
  const onPrimary = ratioLight >= ratioDark ? lightInk : darkInk;

  // Step 3: Derive hover & tonal strong shade while keeping >= 4.5:1 contrast with onPrimary
  const candRgb = hexToRgb(candidate);
  const hoverTarget: [number, number, number] =
    onPrimary === lightInk ? [0, 0, 0] : [255, 255, 255];
  const hoverRgb = mixRgb(candRgb, hoverTarget, 0.14);
  const primaryHover = rgbToHex(hoverRgb[0], hoverRgb[1], hoverRgb[2]);

  const strongTarget: [number, number, number] = palette.isDark
    ? hexToRgb(palette.textPrimary)
    : hexToRgb(palette.textPrimary);
  const strongRgb = mixRgb(candRgb, strongTarget, palette.isDark ? 0.24 : 0.18);
  const primaryStrong = rgbToHex(strongRgb[0], strongRgb[1], strongRgb[2]);

  const [r, g, b] = candRgb;
  const primaryGlow = `rgba(${r}, ${g}, ${b}, ${glowAlpha})`;
  const primarySoft = `rgba(${r}, ${g}, ${b}, ${softAlpha})`;

  return {
    primary: candidate,
    primaryHover,
    primaryGlow,
    primarySoft,
    primaryStrong,
    onPrimary,
    contrastOnCard: Number(getContrastRatio(candidate, palette.bgCard).toFixed(2)),
    contrastOnPrimary: Number(getContrastRatio(onPrimary, candidate).toFixed(2)),
    adjusted,
  };
}

// ============================================================================
// Art-Directed "Inspirasi Acak" (Smart Harmonious Theme Shuffle)
// ============================================================================

interface InspirationArchetype {
  styleName: string;
  fonts: readonly FontPairingId[];
  surfaces: readonly SurfaceStyleId[];
  heroes: readonly HeroLayoutId[];
  ratios: readonly CardRatioId[];
  densities: readonly CardDensityId[];
  cardSizes: readonly CardSizeId[];
  mobileColumns: readonly MobileColumnsId[];
  orientations: readonly CardOrientationId[];
  imageFits: readonly CardImageFitId[];
  gridGaps: readonly GridGapId[];
  textAligns: readonly CardTextAlignId[];
  motions: readonly CardMotionId[];
  badgeStyles: readonly BadgeStyleId[];
  ctaStyles: readonly CardCTAStyleId[];
  coverRatios: readonly CoverRatioId[];
  abouts: readonly AboutLayoutId[];
  canvases: readonly CanvasBgId[];
}

const INSPIRATION_ARCHETYPES: readonly InspirationArchetype[] = [
  {
    styleName: 'Editorial Butik',
    fonts: ['editorial', 'classic'],
    surfaces: ['hairline', 'elevated'],
    heroes: ['centered', 'split'],
    ratios: ['portrait', 'tall'],
    densities: ['clean', 'standard'],
    cardSizes: ['standard', 'large'],
    mobileColumns: ['2', '1'],
    orientations: ['vertical'],
    imageFits: ['framed', 'cover'],
    gridGaps: ['standard', 'airy'],
    textAligns: ['center', 'left'],
    motions: ['lift', 'zoom'],
    badgeStyles: ['minimal', 'auto'],
    ctaStyles: ['full', 'hidden', 'auto'],
    coverRatios: ['standard', 'tall'],
    abouts: ['editorial', 'showcase'],
    canvases: ['grain', 'ambient', 'solid'],
  },
  {
    styleName: 'Galeri Minimalis',
    fonts: ['swiss', 'modern'],
    surfaces: ['sharp', 'hairline', 'risograph'],
    heroes: ['compact', 'centered'],
    ratios: ['square', 'portrait', 'tall'],
    densities: ['clean', 'standard'],
    cardSizes: ['compact', 'standard', 'large'],
    mobileColumns: ['2'],
    orientations: ['vertical'],
    imageFits: ['cover', 'framed'],
    gridGaps: ['tight', 'standard', 'airy'],
    textAligns: ['left', 'center'],
    motions: ['none', 'zoom', 'lift'],
    badgeStyles: ['minimal', 'ink', 'auto'],
    ctaStyles: ['icon', 'hidden', 'auto'],
    coverRatios: ['slim', 'standard'],
    abouts: ['compact', 'editorial'],
    canvases: ['solid', 'grid', 'dots'],
  },
  {
    styleName: 'Organik Hangat',
    fonts: ['artisanal', 'editorial'],
    surfaces: ['elevated', 'hairline'],
    heroes: ['split', 'centered'],
    ratios: ['portrait', 'square'],
    densities: ['standard', 'detailed'],
    cardSizes: ['standard', 'large'],
    mobileColumns: ['2', '1'],
    orientations: ['vertical'],
    imageFits: ['framed', 'cover'],
    gridGaps: ['standard', 'airy'],
    textAligns: ['left', 'center'],
    motions: ['lift', 'zoom'],
    badgeStyles: ['minimal', 'stamp', 'auto'],
    ctaStyles: ['full', 'auto'],
    coverRatios: ['standard', 'tall'],
    abouts: ['showcase', 'bento'],
    canvases: ['organic', 'grain'],
  },
  {
    styleName: 'Studio Kreatif',
    fonts: ['studio', 'swiss'],
    surfaces: ['glass', 'hairline'],
    heroes: ['split', 'compact'],
    ratios: ['wide', 'landscape', 'square'],
    densities: ['standard'],
    cardSizes: ['compact', 'standard', 'large'],
    mobileColumns: ['2', '1'],
    orientations: ['vertical'],
    imageFits: ['cover', 'contain'],
    gridGaps: ['tight', 'standard'],
    textAligns: ['left'],
    motions: ['lift', 'zoom', 'none'],
    badgeStyles: ['minimal', 'pill', 'auto'],
    ctaStyles: ['icon', 'auto'],
    coverRatios: ['slim', 'standard'],
    abouts: ['showcase', 'bento'],
    canvases: ['ambient', 'dots', 'grain'],
  },
  {
    styleName: 'Katalog Modern',
    fonts: ['modern', 'swiss'],
    surfaces: ['default', 'elevated'],
    heroes: ['split', 'compact'],
    ratios: ['square', 'wide', 'portrait'],
    densities: ['standard', 'detailed'],
    cardSizes: ['compact', 'standard', 'showcase'],
    mobileColumns: ['2', '1'],
    orientations: ['vertical'],
    imageFits: ['cover', 'contain'],
    gridGaps: ['standard', 'tight'],
    textAligns: ['left'],
    motions: ['lift', 'auto'],
    badgeStyles: ['pill', 'auto'],
    ctaStyles: ['auto', 'full', 'icon'],
    coverRatios: ['standard', 'slim'],
    abouts: ['bento', 'compact'],
    canvases: ['solid', 'ambient'],
  },
  {
    styleName: 'Menu & Daftar Cepat',
    fonts: ['classic', 'modern', 'artisanal'],
    surfaces: ['elevated', 'hairline', 'default'],
    heroes: ['compact', 'split'],
    ratios: ['square', 'landscape'],
    densities: ['standard', 'detailed'],
    cardSizes: ['standard', 'large'],
    mobileColumns: ['1'],
    orientations: ['horizontal'],
    imageFits: ['cover', 'framed'],
    gridGaps: ['tight', 'standard'],
    textAligns: ['left'],
    motions: ['lift', 'none'],
    badgeStyles: ['pill', 'ink', 'minimal'],
    ctaStyles: ['icon', 'full', 'auto'],
    coverRatios: ['slim', 'standard'],
    abouts: ['compact', 'bento'],
    canvases: ['solid', 'grain', 'ambient'],
  },
  {
    styleName: 'Krayon Ceria',
    fonts: ['playful', 'modern'],
    surfaces: ['crayon', 'elevated'],
    heroes: ['centered', 'split'],
    ratios: ['square', 'portrait'],
    densities: ['standard', 'clean'],
    cardSizes: ['standard', 'large'],
    mobileColumns: ['2', '1'],
    orientations: ['vertical'],
    imageFits: ['cover', 'framed'],
    gridGaps: ['standard', 'airy'],
    textAligns: ['left', 'center'],
    motions: ['playful', 'auto'],
    badgeStyles: ['pill', 'auto'],
    ctaStyles: ['full', 'auto'],
    coverRatios: ['standard', 'tall'],
    abouts: ['showcase', 'bento'],
    canvases: ['crayon-strokes', 'dots', 'solid'],
  },
  {
    styleName: 'Sketsa Doodle',
    fonts: ['sketch', 'studio'],
    surfaces: ['sketch', 'risograph', 'notebook-tab', 'sharp'],
    heroes: ['split', 'centered', 'compact'],
    ratios: ['portrait', 'square', 'wide', 'tall'],
    densities: ['standard', 'detailed'],
    cardSizes: ['compact', 'standard', 'large'],
    mobileColumns: ['2'],
    orientations: ['vertical', 'horizontal'],
    imageFits: ['framed', 'cover'],
    gridGaps: ['tight', 'standard'],
    textAligns: ['left', 'center'],
    motions: ['playful', 'lift', 'auto'],
    badgeStyles: ['stamp', 'ink', 'auto'],
    ctaStyles: ['full', 'icon', 'auto'],
    coverRatios: ['slim', 'standard'],
    abouts: ['bento', 'editorial', 'compact'],
    canvases: ['doodle', 'notebook', 'grain'],
  },
];

function pickOne<T>(items: readonly T[], rng: () => number): T {
  const idx = Math.min(items.length - 1, Math.floor(rng() * items.length));
  return items[idx];
}

/**
 * Generates a cohesive, art-directed storefront theme combination ("Inspirasi Acak")
 * that respects typography/surface/canvas harmony, exercises decoupled card dimensions
 * and craft axes, guarantees WCAG AA/AAA contrast, and avoids repeating the active palette.
 */
export function generateRandomThemeInspiration(
  current?: StorefrontThemeConfig | null,
  rng: () => number = Math.random,
): RandomThemeInspirationResult {
  const paletteCandidates = current
    ? PUBLIC_PALETTES.filter((p) => p.id !== current.palette)
    : PUBLIC_PALETTES;
  const chosenPalette = pickOne(
    paletteCandidates.length > 0 ? paletteCandidates : PUBLIC_PALETTES,
    rng,
  );

  const modeSwatches = getCuratedAccentSwatches(chosenPalette.isDark);
  const useNativeAccent = rng() < 0.35;
  let accentHex = '';
  let accentLabel = 'Bawaan Palet';

  if (!useNativeAccent) {
    const swatchPool = current?.accent_color
      ? modeSwatches.filter((sw) => sw.hex.toLowerCase() !== current.accent_color.toLowerCase())
      : modeSwatches;
    const chosenSwatch = pickOne(swatchPool.length > 0 ? swatchPool : modeSwatches, rng);
    accentHex = chosenSwatch.hex;
    accentLabel = chosenSwatch.name;
  }

  const archetype = pickOne(INSPIRATION_ARCHETYPES, rng);
  const fontPairing = pickOne(archetype.fonts, rng);
  const surfaceStyle = pickOne(archetype.surfaces, rng);
  const heroLayout = pickOne(archetype.heroes, rng);
  const cardRatio = pickOne(archetype.ratios, rng);
  const cardDensity = pickOne(archetype.densities, rng);
  const cardSize = pickOne(archetype.cardSizes, rng);
  const cardOrientation = pickOne(archetype.orientations, rng);
  const mobileColumns: MobileColumnsId =
    cardOrientation === 'horizontal' ? '1' : pickOne(archetype.mobileColumns, rng);
  const cardImageFit = pickOne(archetype.imageFits, rng);
  const gridGap = pickOne(archetype.gridGaps, rng);
  const cardTextAlign: CardTextAlignId =
    cardOrientation === 'horizontal' ? 'left' : pickOne(archetype.textAligns, rng);
  const cardMotion = pickOne(archetype.motions, rng);
  const badgeStyle = pickOne(archetype.badgeStyles, rng);
  const cardCtaStyle = pickOne(archetype.ctaStyles, rng);
  const coverRatio = pickOne(archetype.coverRatios, rng);
  const aboutLayout = pickOne(archetype.abouts, rng);
  const canvasPool =
    surfaceStyle === 'glass'
      ? (['ambient', 'grain', 'organic'] as const)
      : archetype.canvases;
  const canvasBg = pickOne(canvasPool, rng);

  const config: StorefrontThemeConfig = {
    template_id: '',
    palette: chosenPalette.id,
    accent_color: accentHex,
    font_pairing: fontPairing,
    surface_style: surfaceStyle,
    hero_layout: heroLayout,
    card_ratio: cardRatio,
    card_density: cardDensity,
    card_size: cardSize,
    card_custom_width: 0,
    card_custom_ratio: 0,
    mobile_columns: mobileColumns,
    card_orientation: cardOrientation,
    card_image_fit: cardImageFit,
    card_radius: 'auto',
    card_elevation: 'auto',
    grid_gap: gridGap,
    card_text_align: cardTextAlign,
    card_motion: cardMotion,
    badge_style: badgeStyle,
    card_cta_style: cardCtaStyle,
    cover_ratio: coverRatio,
    about_layout: aboutLayout,
    canvas_bg: canvasBg,
    canvas_intensity: 'balanced',
    accent_ornament: 'auto',
  };

  const fontLabel = FONT_PAIRING_MAP[fontPairing]?.headingLabel || fontPairing;
  const surfaceLabel = SURFACE_STYLES.find((s) => s.id === surfaceStyle)?.name || surfaceStyle;
  const ratioLabel = resolveCardRatioDisplayLabel(cardRatio, 0);
  const layoutHint =
    cardOrientation === 'horizontal'
      ? 'Horizontal'
      : cardImageFit === 'framed'
        ? `Bingkai ${ratioLabel}`
        : ratioLabel;

  return {
    config,
    styleName: archetype.styleName,
    paletteName: chosenPalette.name,
    accentLabel,
    summary: `${chosenPalette.name} · ${fontLabel} · ${surfaceLabel} · ${layoutHint}`,
  };
}

// ============================================================================
// On-Demand Google Fonts Loader & Document Attribute Synchronizer
// ============================================================================

export function ensureFontPairingLoaded(fontPairing: FontPairingId): void {
  if (typeof document === 'undefined') return;
  const def = FONT_PAIRING_MAP[fontPairing];
  if (!def || !def.googleFontsHref) return;
  const attrSelector = `link[data-catavor-font-pairing="${fontPairing}"]`;
  if (document.head.querySelector(attrSelector)) return;
  try {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = def.googleFontsHref;
    link.setAttribute('data-catavor-font-pairing', fontPairing);
    document.head.appendChild(link);
  } catch {
    // Ignore DOM insertion failures in non-browser test environments
  }
}

const CUSTOM_ACCENT_PROPS = [
  '--primary',
  '--primary-hover',
  '--primary-glow',
  '--primary-soft',
  '--primary-strong',
  '--on-primary',
] as const;

const CUSTOM_CARD_DIMENSION_PROPS = [
  '--catavor-card-min-w',
  '--catavor-card-horiz-min-w',
  '--catavor-card-aspect',
  '--catavor-card-aspect-horiz',
] as const;

const MODULAR_DATA_ATTRS = [
  'data-font',
  'data-surface',
  'data-hero',
  'data-card-ratio',
  'data-card-density',
  'data-card-size',
  'data-card-custom-width',
  'data-card-custom-ratio',
  'data-mobile-columns',
  'data-card-orientation',
  'data-card-image-fit',
  'data-card-radius',
  'data-card-elevation',
  'data-grid-gap',
  'data-card-align',
  'data-card-motion',
  'data-badge-style',
  'data-card-cta',
  'data-cover-ratio',
  'data-about-layout',
  'data-canvas',
  'data-canvas-intensity',
  'data-ornament',
  'data-detail-surface',
] as const;

export function clearStorefrontModularThemeFromDocument(): void {
  if (typeof document === 'undefined') return;
  const targets = [document.documentElement, document.body].filter(Boolean) as HTMLElement[];
  for (const el of targets) {
    for (const attr of MODULAR_DATA_ATTRS) {
      el.removeAttribute(attr);
    }
    for (const prop of CUSTOM_ACCENT_PROPS) {
      el.style.removeProperty(prop);
    }
    for (const prop of CUSTOM_CARD_DIMENSION_PROPS) {
      el.style.removeProperty(prop);
    }
  }
}

export function applyStorefrontModularThemeToDocument(
  rawConfig: unknown,
  fallbackPalette?: string | null,
): StorefrontThemeConfig {
  const cfg = normalizeStorefrontThemeConfig(rawConfig, fallbackPalette);
  ensureFontPairingLoaded(cfg.font_pairing);

  if (typeof document === 'undefined') return cfg;
  const targets = [document.documentElement, document.body].filter(Boolean) as HTMLElement[];
  applyStorefrontThemeToElements(cfg, targets);
  return cfg;
}

export function applyStorefrontThemeToElements(cfg: StorefrontThemeConfig, targets: HTMLElement[]) {
  const resolvedAccent = cfg.accent_color
    ? resolveAccessibleAccent(cfg.accent_color, cfg.palette)
    : null;
  const customWidth = sanitizeCardCustomWidth(cfg.card_custom_width);
  const customRatio = sanitizeCardCustomRatio(cfg.card_custom_ratio);
  const effectiveHeightFactor = resolveEffectiveCardHeightFactor(cfg.card_ratio, customRatio);
  const clampedHorizFactor = Math.max(0.75, Math.min(1.25, effectiveHeightFactor));

  for (const el of targets) {
    el.setAttribute('data-font', cfg.font_pairing);
    el.setAttribute('data-surface', cfg.surface_style);
    el.setAttribute('data-hero', cfg.hero_layout);
    el.setAttribute('data-card-ratio', cfg.card_ratio);
    el.setAttribute('data-card-density', cfg.card_density);
    el.setAttribute('data-card-size', cfg.card_size || 'standard');
    el.setAttribute('data-mobile-columns', cfg.mobile_columns || '2');
    el.setAttribute('data-card-orientation', cfg.card_orientation || 'vertical');
    el.setAttribute('data-card-image-fit', cfg.card_image_fit || 'contain');
    el.setAttribute('data-card-radius', cfg.card_radius || 'auto');
    el.setAttribute('data-card-elevation', cfg.card_elevation || 'auto');
    el.setAttribute('data-grid-gap', cfg.grid_gap || 'standard');
    el.setAttribute('data-card-align', cfg.card_text_align || 'left');
    el.setAttribute('data-card-motion', cfg.card_motion || 'auto');
    el.setAttribute('data-badge-style', cfg.badge_style || 'auto');
    el.setAttribute('data-card-cta', cfg.card_cta_style || 'auto');
    el.setAttribute('data-cover-ratio', cfg.cover_ratio || 'standard');
    el.setAttribute('data-about-layout', cfg.about_layout);
    el.setAttribute('data-canvas', cfg.canvas_bg);
    el.setAttribute('data-canvas-intensity', cfg.canvas_intensity || 'balanced');
    el.setAttribute('data-ornament', resolveEffectiveTopOrnament(cfg.surface_style, cfg.accent_ornament));
    el.setAttribute('data-detail-surface', cfg.detail_surface || 'auto');

    if (customWidth > 0) {
      el.setAttribute('data-card-custom-width', 'true');
      el.style.setProperty('--catavor-card-min-w', `${customWidth}px`);
      el.style.setProperty('--catavor-card-horiz-min-w', `${Math.round(customWidth * 1.48)}px`);
    } else {
      el.removeAttribute('data-card-custom-width');
      el.style.removeProperty('--catavor-card-min-w');
      el.style.removeProperty('--catavor-card-horiz-min-w');
    }

    if (customRatio > 0) {
      el.setAttribute('data-card-custom-ratio', 'true');
      el.style.setProperty('--catavor-card-aspect', `1 / ${customRatio}`);
    } else {
      el.removeAttribute('data-card-custom-ratio');
      el.style.removeProperty('--catavor-card-aspect');
    }
    el.style.setProperty('--catavor-card-aspect-horiz', `1 / ${clampedHorizFactor}`);

    if (resolvedAccent) {
      el.style.setProperty('--primary', resolvedAccent.primary);
      el.style.setProperty('--primary-hover', resolvedAccent.primaryHover);
      el.style.setProperty('--primary-glow', resolvedAccent.primaryGlow);
      el.style.setProperty('--primary-soft', resolvedAccent.primarySoft);
      el.style.setProperty('--primary-strong', resolvedAccent.primaryStrong);
      el.style.setProperty('--on-primary', resolvedAccent.onPrimary);
    } else {
      for (const prop of CUSTOM_ACCENT_PROPS) {
        el.style.removeProperty(prop);
      }
    }
  }
}

export function readServerInjectedStoreThemeConfig(slug?: string | null): StorefrontThemeConfig | null {
  if (typeof document === 'undefined') return null;
  try {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="catavor-store-theme-config"]');
    if (!meta) return null;
    const metaSlug = (meta.getAttribute('data-slug') || '').trim().toLowerCase();
    const targetSlug = String(slug || '').trim().toLowerCase();
    if (metaSlug && targetSlug && metaSlug !== targetSlug) return null;
    const content = meta.getAttribute('content');
    if (!content || !content.trim().startsWith('{')) return null;
    return normalizeStorefrontThemeConfig(content);
  } catch {
    return null;
  }
}

export const STORE_COVER_POSITIONS: ReadonlyArray<{
  id: StoreCoverPosition;
  label: string;
  objectPosition: string;
}> = [
  { id: 'top', label: 'Atas', objectPosition: 'center top' },
  { id: 'center', label: 'Tengah', objectPosition: 'center center' },
  { id: 'bottom', label: 'Bawah', objectPosition: 'center bottom' },
];

export function normalizeStoreCoverPosition(raw?: string | null): StoreCoverPosition {
  const clean = String(raw || '').trim().toLowerCase();
  if (clean === 'top' || clean === 'center' || clean === 'bottom') {
    return clean;
  }
  return 'center';
}

export function resolveCoverObjectPosition(raw?: string | null): string {
  const pos = normalizeStoreCoverPosition(raw);
  if (pos === 'top') return 'center top';
  if (pos === 'bottom') return 'center bottom';
  return 'center center';
}

export type StoreLogoRadiusTier = 'sm' | 'md' | 'lg';

export function resolveStoreLogoRadius(
  cfg: Pick<StorefrontThemeConfig, 'surface_style' | 'card_radius'>,
  sizeTier: StoreLogoRadiusTier = 'md',
): string {
  const radiusOverride = cfg.card_radius || 'auto';
  if (radiusOverride !== 'auto') {
    if (radiusOverride === 'sharp') {
      return sizeTier === 'sm' ? '3px' : '4px';
    }
    if (radiusOverride === 'soft') {
      return sizeTier === 'sm' ? '8px' : sizeTier === 'lg' ? '12px' : '10px';
    }
    if (radiusOverride === 'rounded') {
      return '999px';
    }
    if (radiusOverride === 'organic') {
      return sizeTier === 'sm'
        ? '13px 8px 14px 9px / 9px 14px 8px 13px'
        : '20px 13px 22px 14px / 14px 22px 13px 20px';
    }
  }

  switch (cfg.surface_style) {
    case 'elevated':
      return '999px';
    case 'sharp':
      return sizeTier === 'sm' ? '3px' : '4px';
    case 'risograph':
      return sizeTier === 'sm' ? '4px' : '6px';
    case 'sketch':
      return '56% 44% 52% 48% / 48% 54% 46% 52%';
    case 'crayon':
      return sizeTier === 'sm'
        ? '13px 9px 14px 10px / 10px 14px 9px 13px'
        : '20px 14px 22px 16px / 16px 22px 14px 20px';
    case 'notebook-tab':
      return sizeTier === 'sm' ? '8px 8px 3px 3px' : '10px 10px 4px 4px';
    case 'hairline':
      return sizeTier === 'sm' ? '8px' : '12px';
    default:
      return sizeTier === 'sm' ? '9px' : sizeTier === 'lg' ? '14px' : '12px';
  }
}

export function normalizeHexColorInput(raw: string): string | null {
  const cleaned = String(raw || '').trim().replace(/^#+/, '');
  if (/^[0-9a-f]{3}$/i.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((ch) => `${ch}${ch}`)
      .join('')
      .toLowerCase();
    return `#${expanded}`;
  }
  if (/^[0-9a-f]{6}$/i.test(cleaned)) {
    return `#${cleaned.toLowerCase()}`;
  }
  return null;
}

export function writeServerInjectedStoreThemeConfig(slug: string, cfg: StorefrontThemeConfig): void {
  if (typeof document === 'undefined') return;
  try {
    const cleanSlug = slug.trim().toLowerCase();
    const meta = document.querySelector<HTMLMetaElement>('meta[name="catavor-store-theme-config"]');
    if (meta) {
      const metaSlug = (meta.getAttribute('data-slug') || '').trim().toLowerCase();
      if (!metaSlug || metaSlug === cleanSlug) {
        meta.setAttribute('content', JSON.stringify(cfg));
        meta.setAttribute('data-slug', cleanSlug);
      }
    }
  } catch {
    // Ignore DOM errors
  }
}
