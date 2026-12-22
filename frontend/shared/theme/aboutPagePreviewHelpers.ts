import type { CSSProperties } from 'react';
import { decodeHtmlEntities } from '../text/htmlEntities.ts';
import {
  ABOUT_LAYOUTS,
  resolveCanvasIntensityMultiplier,
  type AboutLayoutId,
  type CanvasBgId,
  type CanvasIntensityId,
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
  canvasIntensity: CanvasIntensityId = 'balanced',
): CSSProperties {
  const mult = resolveCanvasIntensityMultiplier(canvasIntensity);
  const scaleAlpha = (base: number, maxCap = 0.85) =>
    Number(Math.min(maxCap, Math.max(0.02, base * mult)).toFixed(3));
  const inkAlphaDot = scaleAlpha(palette.isDark ? 0.22 : 0.16, 0.52);
  const inkAlphaGrid = scaleAlpha(palette.isDark ? 0.12 : 0.085, 0.32);
  const inkRgbaDot = hexToRgba(palette.textPrimary, inkAlphaDot);
  const inkRgbaGrid = hexToRgba(palette.textPrimary, inkAlphaGrid);
  const primaryGlowStrong = hexToRgba(primaryHex, scaleAlpha(palette.isDark ? 0.24 : 0.16, 0.44));
  const primaryGlowSoft = hexToRgba(primaryHex, scaleAlpha(palette.isDark ? 0.14 : 0.09, 0.28));

  switch (canvasBg) {
    case 'ambient':
      return {
        backgroundColor: palette.bgDeep,
        backgroundImage: `radial-gradient(ellipse 90% 55% at 50% -10%, ${primaryGlowStrong} 0%, transparent 66%), radial-gradient(circle at 12% 45%, ${primaryGlowSoft} 0%, transparent 48%), radial-gradient(circle at 88% 82%, ${primaryGlowSoft} 0%, transparent 50%)`,
      };
    case 'grain': {
      const grainOp = scaleAlpha(palette.isDark ? 0.11 : 0.075, 0.2);
      return {
        backgroundColor: palette.bgDeep,
        backgroundImage: `radial-gradient(ellipse 90% 55% at 50% -12%, ${hexToRgba(primaryHex, scaleAlpha(palette.isDark ? 0.12 : 0.07, 0.24))} 0%, transparent 64%), url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)' opacity='${grainOp}'/%3E%3C/svg%3E")`,
        backgroundRepeat: 'no-repeat, repeat',
        backgroundSize: '100% 100%, 120px 120px',
      };
    }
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
      const waveStroke = encodeURIComponent(hexToRgba(primaryHex, scaleAlpha(palette.isDark ? 0.28 : 0.2, 0.52)));
      return {
        backgroundColor: palette.bgDeep,
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cg fill='none' stroke='${waveStroke}' stroke-width='1.15'%3E%3Cpath d='M0 28 C 30 14, 90 42, 120 28'/%3E%3Cpath d='M0 68 C 34 54, 86 82, 120 68'/%3E%3Cpath d='M0 106 C 30 94, 90 118, 120 106'/%3E%3C/g%3E%3C/svg%3E")`,
        backgroundRepeat: 'repeat',
        backgroundSize: '120px 120px',
      };
    }
    case 'crayon-strokes': {
      const c1 = encodeURIComponent(palette.isDark ? '#f87171' : '#e0314b');
      const c2 = encodeURIComponent(palette.isDark ? '#7dd3fc' : '#2563eb');
      const c3 = encodeURIComponent(palette.isDark ? '#f4c95d' : '#eab308');
      const c4 = encodeURIComponent(palette.isDark ? '#86d9b8' : '#1f8a5b');
      const auraOp = scaleAlpha(0.12, 0.22);
      const strokeOp = scaleAlpha(0.34, 0.62);
      return {
        backgroundColor: palette.bgDeep,
        backgroundImage: `radial-gradient(circle at 14% 20%, ${hexToRgba(palette.isDark ? '#f87171' : '#e0314b', auraOp)} 0%, transparent 40%), radial-gradient(circle at 86% 78%, ${hexToRgba(palette.isDark ? '#7dd3fc' : '#2563eb', auraOp)} 0%, transparent 42%), url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cg fill='none' stroke-linecap='round' opacity='${strokeOp}'%3E%3Cpath d='M10 24 C 18 12, 30 14, 34 24 C 38 34, 48 30, 54 20' stroke='${c1}' stroke-width='2.4'/%3E%3Cpath d='M84 18 L 87 24 L 94 25 L 89 30 L 90 36 L 84 33 L 78 36 L 79 30 L 74 25 L 81 24 Z' stroke='${c3}' stroke-width='2'/%3E%3Ccircle cx='96' cy='82' r='8' stroke='${c2}' stroke-width='2.2'/%3E%3Cpath d='M18 88 Q 30 76, 42 88 T 66 88' stroke='${c4}' stroke-width='2.4'/%3E%3C/g%3E%3C/svg%3E")`,
        backgroundRepeat: 'no-repeat, no-repeat, repeat',
        backgroundSize: '100% 100%, 100% 100%, 120px 120px',
      };
    }
    case 'doodle': {
      const ink = encodeURIComponent(hexToRgba(palette.textPrimary, scaleAlpha(palette.isDark ? 0.26 : 0.22, 0.48)));
      return {
        backgroundColor: palette.bgDeep,
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='110' height='110' viewBox='0 0 110 110'%3E%3Cg fill='none' stroke='${ink}' stroke-width='1.35' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M14 18 Q 22 10, 30 18 T 46 18'/%3E%3Cpath d='M82 14 L 84 21 L 91 23 L 84 25 L 82 32 L 80 25 L 73 23 L 80 21 Z'/%3E%3Crect x='14' y='62' width='16' height='12' rx='2.5' stroke-dasharray='3 2' transform='rotate(-5 22 68)'/%3E%3Cpath d='M64 76 L 86 72 M 80 68 L 86 72 L 81 77'/%3E%3Ccircle cx='52' cy='46' r='5' stroke-dasharray='2.5 2.5'/%3E%3C/g%3E%3C/svg%3E")`,
        backgroundRepeat: 'repeat',
        backgroundSize: '110px 110px',
      };
    }
    case 'notebook': {
      const major = hexToRgba(primaryHex, scaleAlpha(palette.isDark ? 0.24 : 0.16, 0.45));
      const minor = hexToRgba(palette.textPrimary, scaleAlpha(palette.isDark ? 0.10 : 0.08, 0.24));
      return {
        backgroundColor: palette.bgDeep,
        backgroundImage: `linear-gradient(to right, ${major} 1px, transparent 1px), linear-gradient(to bottom, ${major} 1px, transparent 1px), linear-gradient(to right, ${minor} 1px, transparent 1px), linear-gradient(to bottom, ${minor} 1px, transparent 1px)`,
        backgroundSize: '48px 48px, 48px 48px, 12px 12px, 12px 12px',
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
  const cleaned = decodeHtmlEntities(String(raw || ''))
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
      const content = stripPlainTextExcerpt(String(rec.content || rec.desc || ''), 240);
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
