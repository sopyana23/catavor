import { resolveStorefrontBrandingPolicy } from '../branding/storefrontBrandingTier.ts';
import { formatShareDisplayHost } from '../custom-domain/qrPosterTemplate.ts';

import { decodeHtmlEntities } from '../text/htmlEntities.ts';

export interface ShareStoreContext {
  storeSlug: string;
  storeTitle?: string;
  storeSlogan?: string;
  aboutDescription?: string;
  storeLogoUrl?: string;
  storeCoverUrl?: string;
  storeCoverPosition?: string;
  storeTheme?: string;
  themeConfig?: unknown;
  plan?: string;
  customDomain?: string | null;
  customDomainStatus?: string;
  /**
   * Optional server-verified canonical store/item URL (e.g. from GET /api/u/:slug/qr?verify_domain=1).
   * When present, takes precedence so printed QR cards, Story cards, and share links never mismatch.
   */
  verifiedCanonicalUrl?: string;
  totalItemsCount?: number;
}

export interface ShareItemPayload {
  id: number | string;
  name?: string;
  price?: number | string | null;
  category?:
    | string
    | { name?: string | null; title?: string | null; label?: string | null }
    | null;
  category_name?: string | null;
  class?: string;
  species_class?: string | null;
  product_type?: string;
  description?: string;
  image_url?: string;
  detailed_info?: {
    images?: string[];
    [key: string]: unknown;
  };
  stock?: number | null;
  is_active?: boolean;
  unit?: string;
}

export type ShareTarget =
  | { kind: 'store' }
  | { kind: 'item'; item: ShareItemPayload };

export interface ShareTierAttribution {
  tier: 'free' | 'pro_starter' | 'pro_business';
  isWhiteLabel: boolean;
  chatFooter: string;
  cardFooterLeft: string;
  cardFooterRight: string;
}

export interface SocialShareBundle {
  kind: 'store' | 'item';
  canonicalUrl: string;
  displayHost: string;
  storeTitle: string;
  title: string;
  subtitle: string;
  badgeLabel: string;
  priceLabel: string;
  whatsappText: string;
  whatsappUrl: string;
  telegramText: string;
  telegramUrl: string;
  xText: string;
  xUrl: string;
  facebookUrl: string;
  copyMessageText: string;
  storyCaption: string;
  nativeShareData: {
    title: string;
    text: string;
    url?: string;
  };
  attribution: ShareTierAttribution;
}

const PRODUCT_TYPE_LABELS: Record<string, string> = {
  physical: 'Produk Fisik',
  food: 'Kuliner & Minuman',
  digital: 'Produk Digital',
  service: 'Layanan & Jasa',
  plant: 'Tanaman',
  fauna: 'Fauna',
  property: 'Properti',
  automotive: 'Otomotif',
};

function cleanSingleLine(raw?: string | null): string {
  return decodeHtmlEntities(String(raw || '')).replace(/\s+/g, ' ').trim();
}

function truncateClean(raw: string, maxChars: number): string {
  const clean = cleanSingleLine(raw);
  if (!clean || clean.length <= maxChars) return clean;
  const sliced = clean.slice(0, Math.max(1, maxChars - 3));
  const lastSpace = sliced.lastIndexOf(' ');
  const base = lastSpace > maxChars * 0.55 ? sliced.slice(0, lastSpace) : sliced;
  return `${base.trim()}...`;
}

export function formatRupiahAmount(rawPrice: number | string | null | undefined): string {
  const numeric = typeof rawPrice === 'string'
    ? Number(rawPrice.replace(/[^\d.-]/g, ''))
    : Number(rawPrice);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return 'Hubungi Penjual';
  }
  const rounded = Math.round(numeric);
  const formatted = String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Rp ${formatted}`;
}

export function resolveShareAttribution(
  plan?: string | null,
  customDomain?: string | null,
  customDomainStatus?: string | null,
  storeTitle?: string | null,
): ShareTierAttribution {
  const isCustomDomain = Boolean(
    cleanSingleLine(customDomain) &&
    cleanSingleLine(customDomainStatus).toLowerCase() === 'active',
  );
  const policy = resolveStorefrontBrandingPolicy({ plan, isCustomDomain });
  const safeStore = cleanSingleLine(storeTitle) || 'Katalog Resmi';

  if (!policy.showFooterPlatformAttribution) {
    return {
      tier: 'pro_business',
      isWhiteLabel: true,
      chatFooter: '',
      cardFooterLeft: safeStore,
      cardFooterRight: 'Katalog Resmi',
    };
  }

  if (policy.tier === 'pro_starter') {
    return {
      tier: 'pro_starter',
      isWhiteLabel: false,
      chatFooter: 'Didukung Catavor',
      cardFooterLeft: `${safeStore} · Didukung Catavor`,
      cardFooterRight: 'Katalog Digital',
    };
  }

  return {
    tier: 'free',
    isWhiteLabel: false,
    chatFooter: 'Katalog digital di Catavor',
    cardFooterLeft: 'Dibuat dengan Catavor',
    cardFooterRight: 'Katalog Digital',
  };
}

export function resolveShareTargetUrl(
  store: ShareStoreContext,
  target: ShareTarget,
  fallbackOrigin = 'https://catavor.com',
): string {
  const verifiedUrl = cleanSingleLine(store.verifiedCanonicalUrl);
  if (verifiedUrl && /^https?:\/\//i.test(verifiedUrl)) {
    if (target.kind === 'item') {
      const itemId = cleanSingleLine(String(target.item?.id ?? ''));
      if (itemId && !/[?&]item=/i.test(verifiedUrl)) {
        const sep = verifiedUrl.includes('?') ? '&' : '?';
        return `${verifiedUrl.replace(/\/+$/, '')}${sep}item=${encodeURIComponent(itemId)}`;
      }
    }
    return verifiedUrl.replace(/\/+$/, '');
  }

  const cleanSlug = cleanSingleLine(store.storeSlug).toLowerCase();
  const cleanDomain = cleanSingleLine(store.customDomain).toLowerCase();
  const domainActive = cleanDomain && cleanSingleLine(store.customDomainStatus).toLowerCase() === 'active';

  let baseStoreUrl = '';
  if (domainActive) {
    baseStoreUrl = `https://${cleanDomain}`;
  } else if (cleanSlug) {
    const runtimeOrigin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin.replace(/\/+$/, '')
        : fallbackOrigin.replace(/\/+$/, '');
    const hostMeta =
      typeof document !== 'undefined'
        ? document.querySelector('meta[name="catavor-custom-domain-slug"]')?.getAttribute('content')?.trim().toLowerCase()
        : '';
    if (hostMeta && hostMeta === cleanSlug) {
      baseStoreUrl = runtimeOrigin;
    } else {
      baseStoreUrl = `${runtimeOrigin}/${cleanSlug}`;
    }
  } else {
    baseStoreUrl = fallbackOrigin.replace(/\/+$/, '');
  }

  if (target.kind === 'item') {
    const itemId = cleanSingleLine(String(target.item?.id ?? ''));
    if (itemId) {
      return `${baseStoreUrl.replace(/\/+$/, '')}?item=${encodeURIComponent(itemId)}`;
    }
  }
  return baseStoreUrl;
}

export function resolvePrimaryItemImage(item?: ShareItemPayload | null): string {
  if (!item) return '';
  const galleryFirst = Array.isArray(item.detailed_info?.images)
    ? item.detailed_info.images.find((u) => typeof u === 'string' && u.trim().length > 0)
    : '';
  return cleanSingleLine(galleryFirst || item.image_url || '');
}

function extractCategoryText(raw: unknown): string {
  if (typeof raw === 'string') {
    const cleaned = cleanSingleLine(raw);
    return cleaned.toLowerCase() === '[object object]' ? '' : cleaned;
  }
  if (raw && typeof raw === 'object') {
    const rec = raw as Record<string, unknown>;
    const candidate = rec.name ?? rec.title ?? rec.label;
    if (typeof candidate === 'string') {
      const cleaned = cleanSingleLine(candidate);
      return cleaned.toLowerCase() === '[object object]' ? '' : cleaned;
    }
  }
  return '';
}

export function resolveItemCategoryLabel(item?: ShareItemPayload | null): string {
  if (!item) return 'Katalog';
  const rawCat =
    extractCategoryText(item.category) ||
    extractCategoryText(item.category_name) ||
    extractCategoryText(item.class) ||
    extractCategoryText(item.species_class);
  if (rawCat && rawCat.toLowerCase() !== 'umum') return rawCat;
  const typeKey = cleanSingleLine(item.product_type).toLowerCase();
  if (typeKey && PRODUCT_TYPE_LABELS[typeKey]) return PRODUCT_TYPE_LABELS[typeKey];
  return rawCat || 'Item Pilihan';
}

export function buildSocialShareBundle(
  store: ShareStoreContext,
  target: ShareTarget,
  fallbackOrigin = 'https://catavor.com',
): SocialShareBundle {
  const storeTitle = cleanSingleLine(store.storeTitle) || cleanSingleLine(store.storeSlug) || 'Katalog Digital';
  const storeSlogan = cleanSingleLine(store.storeSlogan);
  const aboutExcerpt = truncateClean(store.aboutDescription || '', 220);
  const canonicalUrl = resolveShareTargetUrl(store, target, fallbackOrigin);
  const displayHost = formatShareDisplayHost(canonicalUrl, store.storeSlug);
  const attribution = resolveShareAttribution(
    store.plan,
    store.customDomain,
    store.customDomainStatus,
    storeTitle,
  );

  if (target.kind === 'item') {
    const item = target.item;
    const itemName = cleanSingleLine(item?.name) || 'Item Katalog';
    const priceLabel = formatRupiahAmount(item?.price);
    const categoryLabel = resolveItemCategoryLabel(item);
    const descExcerpt = truncateClean(item?.description || '', 160);

    const waLines: string[] = [
      `*${itemName}*`,
      `Harga: *${priceLabel}*`,
      `Kategori: ${categoryLabel}`,
      `Katalog: ${storeTitle}`,
    ];
    if (descExcerpt) {
      waLines.push('', descExcerpt);
    }
    waLines.push('', 'Lihat detail lengkap & informasi pemesanan:', canonicalUrl);
    if (attribution.chatFooter) {
      waLines.push('', `_${attribution.chatFooter}_`);
    }
    const whatsappText = waLines.join('\n');

    const copyLines: string[] = [
      `${itemName} — ${priceLabel}`,
      `${storeTitle}${categoryLabel ? ` · ${categoryLabel}` : ''}`,
    ];
    if (descExcerpt) {
      copyLines.push(descExcerpt);
    }
    copyLines.push('', `Lihat detail item: ${canonicalUrl}`);
    const copyMessageText = copyLines.join('\n');

    const nativeLines: string[] = [
      itemName,
      `Harga: ${priceLabel}${categoryLabel ? ` · Kategori: ${categoryLabel}` : ''}`,
      `Katalog: ${storeTitle}`,
    ];
    if (descExcerpt) {
      nativeLines.push('', descExcerpt);
    }
    nativeLines.push('', 'Lihat detail lengkap & pemesanan:');
    const nativeShareText = nativeLines.join('\n');
    const nativeShareTitle =
      priceLabel && priceLabel !== 'Hubungi Penjual'
        ? `${itemName} (${priceLabel}) — ${storeTitle}`
        : `${itemName} — ${storeTitle}`;

    const telegramText = `${itemName} (${priceLabel}) — ${storeTitle}${descExcerpt ? `\n${descExcerpt}` : ''}${attribution.chatFooter ? `\n${attribution.chatFooter}` : ''}`;
    const xBase = `${itemName} (${priceLabel}) dari ${storeTitle}`;
    const xText = truncateClean(
      attribution.chatFooter ? `${xBase} · ${attribution.chatFooter}` : xBase,
      210,
    );

    const storyCaption = copyMessageText;

    return {
      kind: 'item',
      canonicalUrl,
      displayHost,
      storeTitle,
      title: itemName,
      subtitle: `${categoryLabel} · ${storeTitle}`,
      badgeLabel: categoryLabel,
      priceLabel,
      whatsappText,
      whatsappUrl: `https://wa.me/?text=${encodeURIComponent(whatsappText)}`,
      telegramText,
      telegramUrl: `https://t.me/share/url?url=${encodeURIComponent(canonicalUrl)}&text=${encodeURIComponent(telegramText)}`,
      xText,
      xUrl: `https://twitter.com/intent/tweet?text=${encodeURIComponent(xText)}&url=${encodeURIComponent(canonicalUrl)}`,
      facebookUrl: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(canonicalUrl)}`,
      copyMessageText,
      storyCaption,
      nativeShareData: {
        title: nativeShareTitle,
        text: nativeShareText,
        url: canonicalUrl,
      },
      attribution,
    };
  }

  // Store Profile share templates
  const descriptionLine = storeSlogan || aboutExcerpt;
  const subtitle = descriptionLine || 'Katalog digital resmi & informasi pemesanan.';
  const waLines: string[] = [`*${storeTitle}*`];
  if (descriptionLine) {
    waLines.push(descriptionLine);
  }
  waLines.push(
    '',
    `Buka katalog resmi: ${canonicalUrl}`,
  );
  if (attribution.chatFooter) {
    waLines.push('', `_${attribution.chatFooter}_`);
  }
  const whatsappText = waLines.join('\n');

  const copyLines: string[] = [storeTitle];
  if (descriptionLine) {
    copyLines.push(descriptionLine);
  }
  copyLines.push('', `Buka katalog resmi: ${canonicalUrl}`);
  const copyMessageText = copyLines.join('\n');

  const nativeShareText = [
    storeTitle,
    subtitle,
    '',
    'Buka katalog resmi:',
  ].join('\n');

  const telegramText = `${storeTitle}${descriptionLine ? `\n${descriptionLine}` : ''}`;
  const xBase = `${storeTitle}${descriptionLine ? ` — ${descriptionLine}` : ' — Katalog Digital Resmi'}`;
  const xText = truncateClean(
    attribution.chatFooter ? `${xBase} · ${attribution.chatFooter}` : xBase,
    210,
  );

  const storyCaption = copyMessageText;

  return {
    kind: 'store',
    canonicalUrl,
    displayHost,
    storeTitle,
    title: storeTitle,
    subtitle,
    badgeLabel: 'Katalog Resmi',
    priceLabel: '',
    whatsappText,
    whatsappUrl: `https://wa.me/?text=${encodeURIComponent(whatsappText)}`,
    telegramText,
    telegramUrl: `https://t.me/share/url?url=${encodeURIComponent(canonicalUrl)}&text=${encodeURIComponent(telegramText)}`,
    xText,
    xUrl: `https://twitter.com/intent/tweet?text=${encodeURIComponent(xText)}&url=${encodeURIComponent(canonicalUrl)}`,
    facebookUrl: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(canonicalUrl)}`,
    copyMessageText,
    storyCaption,
    nativeShareData: {
      title: `${storeTitle} — Katalog Resmi`,
      text: nativeShareText,
      url: canonicalUrl,
    },
    attribution,
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Builds Web Share API (`navigator.share`) payload with strict URL isolation:
 * `url` carries the single canonical/scoped link while `text` contains only
 * clean descriptive copy (never repeating the URL, preventing OS sharesheets
 * from concatenating two identical links).
 */
export function buildNativeSharePayload(params: {
  bundle: SocialShareBundle;
  shareScope?: 'catalog' | 'filtered' | 'about';
  shareUrl: string;
  filterSummaryText?: string;
}): { title: string; text: string; url: string } {
  const { bundle, shareScope = 'catalog', shareUrl, filterSummaryText } = params;
  const targetUrl = cleanSingleLine(shareUrl) || bundle.canonicalUrl;

  let title = bundle.nativeShareData.title;
  let rawText = bundle.nativeShareData.text;

  if (bundle.kind === 'store' && shareScope === 'about') {
    title = `Tentang ${bundle.storeTitle} — Profil Resmi`;
    rawText = [
      `Tentang ${bundle.storeTitle}`,
      'Kenali profil bisnis, jam operasional, lokasi, dan informasi resmi kami.',
      '',
      'Lihat informasi lengkap:',
    ].join('\n');
  } else if (bundle.kind === 'store' && shareScope === 'filtered') {
    const cleanFilter = cleanSingleLine(filterSummaryText);
    title = `${bundle.storeTitle} — Pilihan Terkurasi`;
    rawText = [
      `Pilihan Terkurasi — ${bundle.storeTitle}`,
      ...(cleanFilter ? [`Filter aktif: ${cleanFilter}`] : []),
      '',
      'Telusuri item yang sudah disaring sesuai kebutuhan Anda:',
    ].join('\n');
  }

  let sanitizedText = String(rawText || '');
  for (const candidateUrl of [targetUrl, bundle.canonicalUrl]) {
    const trimmed = cleanSingleLine(candidateUrl);
    if (!trimmed) continue;
    sanitizedText = sanitizedText.replace(new RegExp(escapeRegExp(trimmed), 'g'), '');
  }
  sanitizedText = sanitizedText
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return {
    title,
    text: sanitizedText,
    url: targetUrl,
  };
}
