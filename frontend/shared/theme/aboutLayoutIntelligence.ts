import { decodeHtmlEntities } from '../text/htmlEntities.ts';

export interface ParsedAboutCard {
  icon?: string;
  title: string;
  content: string;
}

export interface ParsedSocialLink {
  platform: string;
  url: string;
  label?: string;
}

export interface AboutContentAnalysisInput {
  aboutDescription?: string | null;
  aboutCards?: unknown;
  aboutDisclaimer?: string | null;
  hasLocation: boolean;
  hasHours: boolean;
  hasWhatsapp: boolean;
  hasWebsite: boolean;
  socialLinks?: unknown;
}

export interface AboutContentAnalysis {
  cards: ParsedAboutCard[];
  socials: ParsedSocialLink[];
  descCharCount: number;
  descParagraphCount: number;
  cardCount: number;
  socialCount: number;
  hasDescription: boolean;
  hasCards: boolean;
  hasDisclaimer: boolean;
  hasSocial: boolean;
  hasOperationalGroup: boolean;
  hasDigitalGroup: boolean;
  hasAnyContactChannel: boolean;
  /** True when merchant story + cards are brief enough that a tall 2-col sidebar would create a P-flag void. */
  isShortNarrative: boolean;
  /** True when body prose should be left-aligned even inside Editorial layout for reading comfort. */
  isLongEditorialProse: boolean;
  /** True when narrow viewports (Mobile / Tablet Mini) should default to progressive disclosure ("Baca selengkapnya"). */
  shouldCollapseOnNarrow: boolean;
  /** True when Desktop / Tablet Wide should promote Narrative to a Lead Band and place Operational & Digital side-by-side. */
  shouldReflowShortNarrative: boolean;
  /** True when social links should render in a compact multi-column grid instead of tall full-width rows. */
  useCompactSocialGrid: boolean;
  /** Symmetric column count (1 or 2) for value cards inside Desktop/Tablet grids (eliminates 3+1 orphan rows). */
  symmetricValueCols: 1 | 2;
}

/**
 * Safely parses `about_cards` whether backend/state provides a JSON array or a serialized JSON string.
 */
export function parseAboutCards(raw: unknown): ParsedAboutCard[] {
  let candidate: unknown = raw;
  if (typeof candidate === 'string') {
    const trimmed = candidate.trim();
    if (!trimmed) return [];
    try {
      candidate = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(candidate)) return [];

  const result: ParsedAboutCard[] = [];
  for (const item of candidate) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const title = typeof rec.title === 'string' ? rec.title.trim() : '';
    const content =
      typeof rec.content === 'string'
        ? rec.content.trim()
        : typeof rec.description === 'string'
          ? rec.description.trim()
          : '';
    const icon = typeof rec.icon === 'string' ? rec.icon.trim() : undefined;
    if (!title && !content) continue;
    result.push({ icon, title, content });
  }
  return result;
}

/**
 * Safely parses `social_links` whether provided as an array or JSON string, keeping only valid platform+url rows.
 */
export function parseSocialLinks(raw: unknown): ParsedSocialLink[] {
  let candidate: unknown = raw;
  if (typeof candidate === 'string') {
    const trimmed = candidate.trim();
    if (!trimmed) return [];
    try {
      candidate = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(candidate)) return [];

  const result: ParsedSocialLink[] = [];
  for (const item of candidate) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const platform = typeof rec.platform === 'string' ? rec.platform.trim() : '';
    const url = typeof rec.url === 'string' ? rec.url.trim() : '';
    const label = typeof rec.label === 'string' ? rec.label.trim() : undefined;
    if (!platform || !url) continue;
    result.push({ platform, url, label });
  }
  return result;
}

export function stripAboutProseForMeasure(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return decodeHtmlEntities(raw)
    .replace(/<[^>]+>/g, ' ')
    .replace(/[*_`~#>-]/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

/**
 * Deterministic, zero-CLS content analyzer driving:
 * 1. Anti-P-Flag Self-Balancing Reflow on Desktop & Tablet Wide when bio is short and channels are rich.
 * 2. Progressive Disclosure ("Baca selengkapnya") on Mobile & Tablet Mini when bio is long.
 * 3. Editorial prose alignment (center for short intro, start/left for multi-paragraph long prose).
 * 4. Compact multi-column social grid & orphan-free value card symmetry.
 */
export function analyzeAboutContent(input: AboutContentAnalysisInput): AboutContentAnalysis {
  const cards = parseAboutCards(input.aboutCards);
  const socials = parseSocialLinks(input.socialLinks);
  const cleanedProse = stripAboutProseForMeasure(input.aboutDescription);
  const paragraphs = cleanedProse
    ? cleanedProse
        .split(/\r?\n\s*\r?\n+/)
        .map((p) => p.trim())
        .filter(Boolean)
    : [];

  const descCharCount = cleanedProse.replace(/\s+/g, ' ').length;
  const descParagraphCount = paragraphs.length;
  const cardCount = cards.length;
  const socialCount = socials.length;

  const hasDescription = descCharCount > 0;
  const hasCards = cardCount > 0;
  // Retired from public Tentang Kami UI; ignore legacy DB text so it never blocks short-narrative reflow
  const hasDisclaimer = false;
  const hasSocial = socialCount > 0;

  const hasOperationalGroup = Boolean(input.hasLocation || input.hasHours || input.hasWhatsapp);
  const hasDigitalGroup = Boolean(input.hasWebsite || hasSocial);
  const hasAnyContactChannel = hasOperationalGroup || hasDigitalGroup;

  const operationalModules =
    (input.hasLocation ? 1 : 0) + (input.hasHours ? 1 : 0) + (input.hasWhatsapp ? 1 : 0);
  const totalChannelModules =
    operationalModules + (input.hasWebsite ? 1 : 0) + (hasSocial ? 1 : 0);

  const isShortNarrative = descCharCount < 360 && cardCount <= 1;
  const isLongEditorialProse = descCharCount > 180 || descParagraphCount >= 2;
  const shouldCollapseOnNarrow = descCharCount > 320 || descParagraphCount >= 3;
  const shouldReflowShortNarrative =
    isShortNarrative &&
    hasOperationalGroup &&
    hasDigitalGroup &&
    (totalChannelModules >= 3 || socialCount >= 3);
  const useCompactSocialGrid = socialCount >= 3;
  const symmetricValueCols: 1 | 2 = cardCount === 2 || cardCount === 4 ? 2 : 1;

  return {
    cards,
    socials,
    descCharCount,
    descParagraphCount,
    cardCount,
    socialCount,
    hasDescription,
    hasCards,
    hasDisclaimer,
    hasSocial,
    hasOperationalGroup,
    hasDigitalGroup,
    hasAnyContactChannel,
    isShortNarrative,
    isLongEditorialProse,
    shouldCollapseOnNarrow,
    shouldReflowShortNarrative,
    useCompactSocialGrid,
    symmetricValueCols,
  };
}
