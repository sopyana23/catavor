export type PublicPaletteId =
  | 'navy'
  | 'atelier'
  | 'velvet'
  | 'emerald'
  | 'nordic'
  | 'cyberpunk'
  | 'ocean'
  | 'pastel'
  | 'cream'
  | 'sage';

export type FontPairingId =
  | 'modern'
  | 'editorial'
  | 'swiss'
  | 'artisanal'
  | 'studio'
  | 'classic';

export type SurfaceStyleId =
  | 'default'
  | 'hairline'
  | 'elevated'
  | 'sharp'
  | 'glass';

export type HeroLayoutId = 'split' | 'centered' | 'compact';
export type CardRatioId = 'square' | 'portrait' | 'landscape';
export type CardDensityId = 'clean' | 'standard' | 'detailed';
export type AboutLayoutId = 'bento' | 'editorial' | 'showcase' | 'compact';
export type CanvasBgId = 'solid' | 'ambient' | 'grain' | 'dots' | 'grid' | 'organic';
export type StoreCoverPosition = 'top' | 'center' | 'bottom';
export type TemplateCategoryId = 'all' | 'editorial' | 'culinary' | 'minimal' | 'dark';

export interface StorefrontThemeConfig {
  template_id: string;
  palette: PublicPaletteId;
  accent_color: string;
  font_pairing: FontPairingId;
  surface_style: SurfaceStyleId;
  hero_layout: HeroLayoutId;
  card_ratio: CardRatioId;
  card_density: CardDensityId;
  about_layout: AboutLayoutId;
  canvas_bg: CanvasBgId;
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
  { id: 'dark', label: 'Kreatif & Gelap' },
];

export interface AccessibleAccentResolution {
  primary: string;
  primaryHover: string;
  primaryGlow: string;
  onPrimary: string;
  contrastOnCard: number;
  contrastOnPrimary: number;
  adjusted: boolean;
}

export const PUBLIC_PALETTES: readonly PaletteDefinition[] = [
  {
    id: 'navy',
    name: 'Biru Putih (Default)',
    desc: 'Bersih, modern, dan selaras dengan tampilan utama Catavor.',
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
    accent: '#93c5fd',
  },
  {
    id: 'atelier',
    name: 'Atelier Ivory',
    desc: 'Kertas gading hangat, tinta espresso, dan nuansa butik editorial.',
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
    id: 'velvet',
    name: 'Oxblood Velvet',
    desc: 'Plum-burgundy gelap elegan dengan aksen dusty rose dan sampanye.',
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
    id: 'sage',
    name: 'Sage & Limestone',
    desc: 'Hijau sage organik dipadukan batu kapur hangat yang menenangkan.',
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
    id: 'cream',
    name: 'Warm Cream',
    desc: 'Krem artisanal hangat dengan hijau hutan klasik.',
    isDark: false,
    bgDeep: '#faf7f2',
    bgCard: '#ffffff',
    bgCardHover: '#f5efe6',
    textPrimary: '#1c2a24',
    textSecondary: '#4a5d54',
    borderLight: 'rgba(15, 81, 50, 0.12)',
    primary: '#0f5132',
    primaryHover: '#0a3d25',
    onPrimary: '#ffffff',
    accent: '#d97706',
  },
  {
    id: 'pastel',
    name: 'Pastel Bloom',
    desc: 'Terang lembut dengan aksen mawar segar untuk fesyen dan gaya hidup.',
    isDark: false,
    bgDeep: '#f8fafc',
    bgCard: '#ffffff',
    bgCardHover: '#f1f5f9',
    textPrimary: '#0f172a',
    textSecondary: '#334155',
    borderLight: 'rgba(225, 29, 72, 0.15)',
    primary: '#d41642',
    primaryHover: '#be123c',
    onPrimary: '#ffffff',
    accent: '#fda4af',
  },
  {
    id: 'emerald',
    name: 'Midnight Emerald',
    desc: 'Gelap modern dengan pendar hijau zamrud yang kontras.',
    isDark: true,
    bgDeep: '#080c14',
    bgCard: '#0f172a',
    bgCardHover: '#16223d',
    textPrimary: '#f8fafc',
    textSecondary: '#cbd5e1',
    borderLight: 'rgba(16, 185, 129, 0.16)',
    primary: '#10b981',
    primaryHover: '#059669',
    onPrimary: '#021c15',
    accent: '#f59e0b',
  },
  {
    id: 'nordic',
    name: 'Midnight Slate',
    desc: 'Gelap slate tenang ala Skandinavia dengan biru berkabut.',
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
    id: 'ocean',
    name: 'Oceanic Azure',
    desc: 'Biru malam korporat dengan aksen biru cerah yang tegas.',
    isDark: true,
    bgDeep: '#081021',
    bgCard: '#0f1c38',
    bgCardHover: '#16284f',
    textPrimary: '#ffffff',
    textSecondary: '#bfdbfe',
    borderLight: 'rgba(59, 130, 246, 0.2)',
    primary: '#4f94fa',
    primaryHover: '#3b82f6',
    onPrimary: '#020817',
    accent: '#38bdf8',
  },
  {
    id: 'cyberpunk',
    name: 'Cyberpunk Neon',
    desc: 'Ungu gelap futuristik berenergi dengan sorotan violet.',
    isDark: true,
    bgDeep: '#0b0716',
    bgCard: '#150d2a',
    bgCardHover: '#221542',
    textPrimary: '#ffffff',
    textSecondary: '#e9d5ff',
    borderLight: 'rgba(168, 85, 247, 0.22)',
    primary: '#b46ef8',
    primaryHover: '#a855f7',
    onPrimary: '#090314',
    accent: '#06b6d4',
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

export const CARD_RATIOS: ReadonlyArray<{ id: CardRatioId; name: string; ratioLabel: string; desc: string }> = [
  {
    id: 'square',
    name: 'Persegi',
    ratioLabel: '1 : 1',
    desc: 'Proporsi universal yang rapi untuk hampir semua jenis item.',
  },
  {
    id: 'portrait',
    name: 'Lookbook',
    ratioLabel: '4 : 5',
    desc: 'Tinggi estetik ala katalog fesyen, parfum, kerajinan, dan kuliner.',
  },
  {
    id: 'landscape',
    name: 'Sinematik',
    ratioLabel: '4 : 3',
    desc: 'Lebar proporsional untuk jasa, studio kreatif, digital, dan properti.',
  },
];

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
];

export const CURATED_ACCENT_SWATCHES: ReadonlyArray<{ name: string; hex: string }> = [
  { name: 'Espresso', hex: '#6b4226' },
  { name: 'Terracotta', hex: '#b4532a' },
  { name: 'Coffee Forest', hex: '#006241' },
  { name: 'Botanical Pine', hex: '#224228' },
  { name: 'Coral Rausch', hex: '#c81040' },
  { name: 'Oxblood Rose', hex: '#e0869a' },
  { name: 'Obsidian Ink', hex: '#18181b' },
  { name: 'Matcha Pine', hex: '#3d634d' },
  { name: 'Royal Cobalt', hex: '#2563eb' },
  { name: 'Linear Indigo', hex: '#818cf8' },
  { name: 'Plum Berry', hex: '#83254f' },
  { name: 'Champagne Gold', hex: '#c9a27e' },
];

export const THEME_STUDIO_TEMPLATES: readonly ThemeTemplatePreset[] = [
  {
    id: 'atelier-ivory',
    name: 'Atelier Ivory',
    vibe: 'Editorial Light',
    category: 'editorial',
    desc: 'Kertas gading hangat, serif majalah, foto lookbook 4:5, dan hero butik tengah.',
    config: {
      template_id: 'atelier-ivory',
      palette: 'atelier',
      accent_color: '',
      font_pairing: 'editorial',
      surface_style: 'hairline',
      hero_layout: 'centered',
      card_ratio: 'portrait',
      card_density: 'standard',
      about_layout: 'editorial',
      canvas_bg: 'grain',
    },
  },
  {
    id: 'editorial-paper',
    name: 'Editorial Paper',
    vibe: 'Warm Terracotta',
    category: 'editorial',
    desc: 'Kanvas kertas hangat dengan aksen tanah liat terakota, serif Fraunces, dan bingkai tipis tenang.',
    config: {
      template_id: 'editorial-paper',
      palette: 'atelier',
      accent_color: '#a9583e',
      font_pairing: 'artisanal',
      surface_style: 'hairline',
      hero_layout: 'split',
      card_ratio: 'portrait',
      card_density: 'standard',
      about_layout: 'editorial',
      canvas_bg: 'grain',
    },
  },
  {
    id: 'maison-monochrome',
    name: 'Maison Monochrome',
    vibe: 'High Fashion',
    category: 'editorial',
    desc: 'Hitam-putih tegas ala rumah mode dengan sudut arsitektural 4px dan galeri lookbook 4:5 bersih.',
    config: {
      template_id: 'maison-monochrome',
      palette: 'navy',
      accent_color: '#0f0f10',
      font_pairing: 'swiss',
      surface_style: 'sharp',
      hero_layout: 'centered',
      card_ratio: 'portrait',
      card_density: 'clean',
      about_layout: 'editorial',
      canvas_bg: 'solid',
    },
  },
  {
    id: 'calm-wellness',
    name: 'Calm Wellness',
    vibe: 'Skincare & Spa',
    category: 'editorial',
    desc: 'Krem pasir lembut berpadu hijau hutan teduh, serif editorial tinggi, dan kartu membulat halus.',
    config: {
      template_id: 'calm-wellness',
      palette: 'atelier',
      accent_color: '#224228',
      font_pairing: 'editorial',
      surface_style: 'elevated',
      hero_layout: 'centered',
      card_ratio: 'portrait',
      card_density: 'standard',
      about_layout: 'editorial',
      canvas_bg: 'organic',
    },
  },
  {
    id: 'rose-boutique',
    name: 'Rose Boutique',
    vibe: 'Soft Fashion',
    category: 'editorial',
    desc: 'Nuansa pastel mawar dengan Playfair Display elegan dan kartu galeri 4:5.',
    config: {
      template_id: 'rose-boutique',
      palette: 'pastel',
      accent_color: '#9d174d',
      font_pairing: 'classic',
      surface_style: 'elevated',
      hero_layout: 'centered',
      card_ratio: 'portrait',
      card_density: 'clean',
      about_layout: 'showcase',
      canvas_bg: 'ambient',
    },
  },
  {
    id: 'roastery-reserve',
    name: 'Roastery Reserve',
    vibe: 'Kopi & Bakery',
    category: 'culinary',
    desc: 'Hijau kedai kopi khas di atas kanvas krem hangat, tombol kapsul, dan info produk lengkap.',
    config: {
      template_id: 'roastery-reserve',
      palette: 'cream',
      accent_color: '#006241',
      font_pairing: 'classic',
      surface_style: 'elevated',
      hero_layout: 'split',
      card_ratio: 'square',
      card_density: 'detailed',
      about_layout: 'showcase',
      canvas_bg: 'grain',
    },
  },
  {
    id: 'matcha-botanical',
    name: 'Matcha Botanical',
    vibe: 'Organic Gen Z',
    category: 'culinary',
    desc: 'Hijau sage & batu kapur lembut dengan serif Fraunces hangat dan kartu membulat.',
    config: {
      template_id: 'matcha-botanical',
      palette: 'sage',
      accent_color: '',
      font_pairing: 'artisanal',
      surface_style: 'elevated',
      hero_layout: 'centered',
      card_ratio: 'portrait',
      card_density: 'standard',
      about_layout: 'showcase',
      canvas_bg: 'organic',
    },
  },
  {
    id: 'artisanal-cream',
    name: 'Warm Artisanal',
    vibe: 'Cafe & Craft',
    category: 'culinary',
    desc: 'Krem hangat, aksen terakota, Fraunces lembut, dan detail lengkap untuk kuliner & kriya.',
    config: {
      template_id: 'artisanal-cream',
      palette: 'cream',
      accent_color: '#9a431d',
      font_pairing: 'artisanal',
      surface_style: 'hairline',
      hero_layout: 'split',
      card_ratio: 'square',
      card_density: 'detailed',
      about_layout: 'bento',
      canvas_bg: 'grain',
    },
  },
  {
    id: 'swiss-minimal',
    name: 'Swiss Gallery',
    vibe: 'Monochrome Minimal',
    category: 'minimal',
    desc: 'Putih-hitam presisi ala studio modern dengan sudut tegas 4px dan header ringkas.',
    config: {
      template_id: 'swiss-minimal',
      palette: 'navy',
      accent_color: '#18181b',
      font_pairing: 'swiss',
      surface_style: 'sharp',
      hero_layout: 'compact',
      card_ratio: 'square',
      card_density: 'clean',
      about_layout: 'compact',
      canvas_bg: 'grid',
    },
  },
  {
    id: 'coral-showcase',
    name: 'Coral Showcase',
    vibe: 'Lifestyle & Travel',
    category: 'minimal',
    desc: 'Kanvas putih lapang dengan aksen koral cerah, kartu membulat lembut, dan fokus foto 4:5.',
    config: {
      template_id: 'coral-showcase',
      palette: 'navy',
      accent_color: '#c81040',
      font_pairing: 'modern',
      surface_style: 'elevated',
      hero_layout: 'compact',
      card_ratio: 'portrait',
      card_density: 'clean',
      about_layout: 'showcase',
      canvas_bg: 'solid',
    },
  },
  {
    id: 'catavor-default',
    name: 'Catavor Classic',
    vibe: 'Clean Platform',
    category: 'minimal',
    desc: 'Tampilan standar biru-putih Catavor yang familiar, cepat, dan informatif.',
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
    id: 'linear-precision',
    name: 'Linear Precision',
    vibe: 'Dark Tech Studio',
    category: 'dark',
    desc: 'Kanvas gelap presisi dengan aksen indigo-lavender, garis tipis 1px, Inter bersih, dan kartu 4:3.',
    config: {
      template_id: 'linear-precision',
      palette: 'nordic',
      accent_color: '#818cf8',
      font_pairing: 'swiss',
      surface_style: 'hairline',
      hero_layout: 'compact',
      card_ratio: 'landscape',
      card_density: 'standard',
      about_layout: 'compact',
      canvas_bg: 'dots',
    },
  },
  {
    id: 'oxblood-velvet',
    name: 'Oxblood Velvet',
    vibe: 'Dark Art-House',
    category: 'dark',
    desc: 'Beludru plum gelap, dusty rose kontras tinggi, galeri bersih 4:5.',
    config: {
      template_id: 'oxblood-velvet',
      palette: 'velvet',
      accent_color: '',
      font_pairing: 'editorial',
      surface_style: 'hairline',
      hero_layout: 'centered',
      card_ratio: 'portrait',
      card_density: 'clean',
      about_layout: 'editorial',
      canvas_bg: 'ambient',
    },
  },
  {
    id: 'studio-noir',
    name: 'Studio Noir',
    vibe: 'Creative Tech Dark',
    category: 'dark',
    desc: 'Gelap slate dengan Space Grotesk, permukaan kaca buram, dan kartu sinematik 4:3.',
    config: {
      template_id: 'studio-noir',
      palette: 'nordic',
      accent_color: '#93c5fd',
      font_pairing: 'studio',
      surface_style: 'glass',
      hero_layout: 'split',
      card_ratio: 'landscape',
      card_density: 'standard',
      about_layout: 'showcase',
      canvas_bg: 'ambient',
    },
  },
] as const;

const VALID_PALETTES = new Set<string>(PUBLIC_PALETTES.map((p) => p.id));
const VALID_FONTS = new Set<string>(FONT_PAIRINGS.map((f) => f.id));
const VALID_SURFACES = new Set<string>(SURFACE_STYLES.map((s) => s.id));
const VALID_HEROES = new Set<string>(HERO_LAYOUTS.map((h) => h.id));
const VALID_RATIOS = new Set<string>(CARD_RATIOS.map((r) => r.id));
const VALID_DENSITIES = new Set<string>(CARD_DENSITIES.map((d) => d.id));
const VALID_ABOUT_LAYOUTS = new Set<string>(ABOUT_LAYOUTS.map((a) => a.id));
const VALID_CANVAS_BGS = new Set<string>(CANVAS_BG_PRESETS.map((c) => c.id));
const STRICT_HEX_RE = /^#[0-9a-fA-F]{6}$/;
const TEMPLATE_ID_RE = /^[a-z0-9-]{1,40}$/;

export function sanitizePaletteId(raw?: string | null): PublicPaletteId {
  const clean = String(raw || '').trim().toLowerCase();
  if (clean === 'dark') return 'emerald';
  if (VALID_PALETTES.has(clean)) return clean as PublicPaletteId;
  return 'navy';
}

export function defaultStorefrontThemeConfig(paletteRaw?: string | null): StorefrontThemeConfig {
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
  const rawAboutLayout = typeof obj.about_layout === 'string' ? obj.about_layout.trim().toLowerCase() : '';
  const rawCanvasBg = typeof obj.canvas_bg === 'string' ? obj.canvas_bg.trim().toLowerCase() : '';

  return {
    template_id: TEMPLATE_ID_RE.test(rawTemplate) ? rawTemplate : '',
    palette: defaults.palette,
    accent_color: STRICT_HEX_RE.test(rawAccent) ? rawAccent : '',
    font_pairing: VALID_FONTS.has(rawFont) ? (rawFont as FontPairingId) : defaults.font_pairing,
    surface_style: VALID_SURFACES.has(rawSurface) ? (rawSurface as SurfaceStyleId) : defaults.surface_style,
    hero_layout: VALID_HEROES.has(rawHero) ? (rawHero as HeroLayoutId) : defaults.hero_layout,
    card_ratio: VALID_RATIOS.has(rawRatio) ? (rawRatio as CardRatioId) : defaults.card_ratio,
    card_density: VALID_DENSITIES.has(rawDensity) ? (rawDensity as CardDensityId) : defaults.card_density,
    about_layout: VALID_ABOUT_LAYOUTS.has(rawAboutLayout) ? (rawAboutLayout as AboutLayoutId) : defaults.about_layout,
    canvas_bg: VALID_CANVAS_BGS.has(rawCanvasBg) ? (rawCanvasBg as CanvasBgId) : defaults.canvas_bg,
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

/**
 * Takes an arbitrary user-picked hex accent color and guarantees:
 * 1) Contrast of `--primary` as text/icon against `--bg-card`, `--bg-deep`, AND
 *    tinted `--primary-glow` pill badges >= 4.5:1 (WCAG AA)
 * 2) Contrast of `--on-primary` text on `--primary` & `--primary-hover` >= 4.5:1 (WCAG AA)
 */
export function resolveAccessibleAccent(
  rawHex: string,
  paletteId: PublicPaletteId,
): AccessibleAccentResolution | null {
  const clean = String(rawHex || '').trim().toLowerCase();
  if (!STRICT_HEX_RE.test(clean)) return null;

  const palette = PALETTE_MAP[paletteId] || PALETTE_MAP.navy;
  const glowAlpha = palette.isDark ? 0.16 : 0.10;
  // Conservative tint check (0.15) covers both 10% pills on bgCard and slightly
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

  // Step 1: Ensure accent is readable across bgCard, bgDeep, and tinted primaryGlow badges (>= 4.6:1)
  if (minSurfaceContrast(candidate) < 4.6) {
    adjusted = true;
    const baseRgb = hexToRgb(candidate);
    const targetRgb: [number, number, number] = palette.isDark ? [252, 248, 250] : [18, 16, 15];
    for (let step = 1; step <= 32; step++) {
      const mixed = mixRgb(baseRgb, targetRgb, step / 32);
      const nextHex = rgbToHex(mixed[0], mixed[1], mixed[2]);
      if (minSurfaceContrast(nextHex) >= 4.7) {
        candidate = nextHex;
        break;
      }
    }
  }

  // Step 2: Pick optimal high-contrast --on-primary ink (#ffffff vs deep dark ink)
  const lightInk = '#ffffff';
  const darkInk = palette.isDark ? '#120b0f' : '#111111';
  const ratioLight = getContrastRatio(lightInk, candidate);
  const ratioDark = getContrastRatio(darkInk, candidate);
  const onPrimary = ratioLight >= ratioDark ? lightInk : darkInk;

  // Step 3: Derive hover fill while keeping >= 4.5:1 contrast with onPrimary
  const candRgb = hexToRgb(candidate);
  const hoverTarget: [number, number, number] =
    onPrimary === lightInk ? [0, 0, 0] : [255, 255, 255];
  const hoverRgb = mixRgb(candRgb, hoverTarget, 0.14);
  const primaryHover = rgbToHex(hoverRgb[0], hoverRgb[1], hoverRgb[2]);

  const [r, g, b] = candRgb;
  const primaryGlow = `rgba(${r}, ${g}, ${b}, ${glowAlpha})`;

  return {
    primary: candidate,
    primaryHover,
    primaryGlow,
    onPrimary,
    contrastOnCard: Number(getContrastRatio(candidate, palette.bgCard).toFixed(2)),
    contrastOnPrimary: Number(getContrastRatio(onPrimary, candidate).toFixed(2)),
    adjusted,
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
  '--on-primary',
] as const;

const MODULAR_DATA_ATTRS = [
  'data-font',
  'data-surface',
  'data-hero',
  'data-card-ratio',
  'data-card-density',
  'data-about-layout',
  'data-canvas',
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
  const resolvedAccent = cfg.accent_color
    ? resolveAccessibleAccent(cfg.accent_color, cfg.palette)
    : null;

  for (const el of targets) {
    el.setAttribute('data-font', cfg.font_pairing);
    el.setAttribute('data-surface', cfg.surface_style);
    el.setAttribute('data-hero', cfg.hero_layout);
    el.setAttribute('data-card-ratio', cfg.card_ratio);
    el.setAttribute('data-card-density', cfg.card_density);
    el.setAttribute('data-about-layout', cfg.about_layout);
    el.setAttribute('data-canvas', cfg.canvas_bg);

    if (resolvedAccent) {
      el.style.setProperty('--primary', resolvedAccent.primary);
      el.style.setProperty('--primary-hover', resolvedAccent.primaryHover);
      el.style.setProperty('--primary-glow', resolvedAccent.primaryGlow);
      el.style.setProperty('--on-primary', resolvedAccent.onPrimary);
    } else {
      for (const prop of CUSTOM_ACCENT_PROPS) {
        el.style.removeProperty(prop);
      }
    }
  }

  return cfg;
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
