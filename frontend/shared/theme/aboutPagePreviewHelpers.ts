import type { CSSProperties } from 'react';
import {
  ABOUT_LAYOUTS,
  type AboutLayoutId,
  type CanvasBgId,
  type PaletteDefinition,
} from './storefrontThemeStudio.ts';

export interface AboutPreviewCardItem {
  title: string;
  content: string;
  icon?: string;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return `rgba(100,116,139,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function buildStorefrontCanvasPreviewStyle(
  canvasBg: CanvasBgId,
  palette: PaletteDefinition,
  primaryHex: string,
): CSSProperties {
  const inkAlphaDot = palette.isDark ? 0.22 : 0.16;
  const inkAlphaGrid = palette.isDark ? 0.12 : 0.085;
  const inkRgbaDot = hexToRgba(palette.textPrimary, inkAlphaDot);
  const inkRgbaGrid = hexToRgba(palette.textPrimary, inkAlphaGrid);
  const primaryGlowStrong = hexToRgba(primaryHex, palette.isDark ? 0.24 : 0.16);
  const primaryGlowSoft = hexToRgba(primaryHex, palette.isDark ? 0.14 : 0.09);

  switch (canvasBg) {
    case 'ambient':
      return {
        backgroundColor: palette.bgDeep,
        backgroundImage: `radial-gradient(ellipse 90% 55% at 50% -10%, ${primaryGlowStrong} 0%, transparent 66%), radial-gradient(circle at 12% 45%, ${primaryGlowSoft} 0%, transparent 48%), radial-gradient(circle at 88% 82%, ${primaryGlowSoft} 0%, transparent 50%)`,
      };
    case 'grain':
      return {
        backgroundColor: palette.bgDeep,
        backgroundImage: `radial-gradient(ellipse 90% 55% at 50% -12%, ${hexToRgba(primaryHex, palette.isDark ? 0.12 : 0.07)} 0%, transparent 64%), url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)' opacity='${palette.isDark ? '0.11' : '0.075'}'/%3E%3C/svg%3E")`,
        backgroundRepeat: 'no-repeat, repeat',
        backgroundSize: '100% 100%, 120px 120px',
      };
    case 'dots':
      return {
        backgroundColor: palette.bgDeep,
        backgroundImage: `radial-gradient(circle, ${inkRgbaDot} 1.1px, transparent 1.1px)`,
        backgroundSize: '14px 14px',
      };
    case 'grid':
      return {
        backgroundColor: palette.bgDeep,
        backgroundImage: `linear-gradient(to right, ${inkRgbaGrid} 1px, transparent 1px), linear-gradient(to bottom, ${inkRgbaGrid} 1px, transparent 1px)`,
        backgroundSize: '20px 20px',
      };
    case 'organic': {
      const waveStroke = encodeURIComponent(hexToRgba(primaryHex, palette.isDark ? 0.28 : 0.2));
      return {
        backgroundColor: palette.bgDeep,
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cg fill='none' stroke='${waveStroke}' stroke-width='1.15'%3E%3Cpath d='M0 28 C 30 14, 90 42, 120 28'/%3E%3Cpath d='M0 68 C 34 54, 86 82, 120 68'/%3E%3Cpath d='M0 106 C 30 94, 90 118, 120 106'/%3E%3C/g%3E%3C/svg%3E")`,
        backgroundRepeat: 'repeat',
        backgroundSize: '120px 120px',
      };
    }
    case 'solid':
    default:
      return {
        backgroundColor: palette.bgDeep,
        backgroundImage: 'none',
      };
  }
}

export function stripPlainTextExcerpt(raw?: string, maxLen = 118): string {
  const cleaned = String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[*_`#>[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen - 1).trimEnd()}...` : cleaned;
}

export function parseAboutPreviewCards(rawCards: unknown): AboutPreviewCardItem[] {
  let list: unknown = rawCards;
  if (typeof rawCards === 'string') {
    const trimmed = rawCards.trim();
    if (!trimmed) return [];
    try {
      list = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  return list
    .map<AboutPreviewCardItem | null>((item) => {
      if (!item || typeof item !== 'object') return null;
      const rec = item as Record<string, unknown>;
      const title = String(rec.title || '').trim();
      const content = String(rec.content || rec.desc || '').trim();
      if (!title && !content) return null;
      return {
        title: title || 'Nilai Unggulan',
        content,
        icon: typeof rec.icon === 'string' ? rec.icon : undefined,
      };
    })
    .filter((entry): entry is AboutPreviewCardItem => entry !== null)
    .slice(0, 3);
}

export function resolveAboutPreviewHeadline(aboutTitle?: string, storeTitle?: string): string {
  const custom = String(aboutTitle || '').trim();
  if (custom) return custom;
  const brand = String(storeTitle || '').trim() || 'Nama Katalog Anda';
  return `Tentang ${brand}`;
}

export function resolveAboutPreviewSubtitle(
  aboutSlogan?: string,
  aboutDescription?: string,
  storeSlogan?: string,
): string {
  const slogan = String(aboutSlogan || '').trim();
  if (slogan) return slogan;
  const excerpt = stripPlainTextExcerpt(aboutDescription, 110);
  if (excerpt) return excerpt;
  const fallbackStore = String(storeSlogan || '').trim();
  if (fallbackStore) return fallbackStore;
  return 'Profil resmi, komitmen kualitas, dan saluran layanan pelanggan Anda tampil di sini.';
}

export function getAboutLayoutMeta(layoutId: AboutLayoutId) {
  return ABOUT_LAYOUTS.find((item) => item.id === layoutId) || ABOUT_LAYOUTS[0];
}
