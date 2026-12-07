import { resolveStorefrontBrandingPolicy } from '../branding/storefrontBrandingTier.ts';
import { formatShareDisplayHost } from '../custom-domain/qrPosterTemplate.ts';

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
  totalItemsCount?: number;
}

export interface ShareItemPayload {
  id: number | string;
  name?: string;
  price?: number | string | null;
  category?: string;
  class?: string;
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
    url: string;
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
};

function cleanSingleLine(raw?: string | null): string {
  return String(raw || '').replace(/\s+/g, ' ').trim();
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

export function resolveItemCategoryLabel(item?: ShareItemPayload | null): string {
  if (!item) return 'Katalog';
  const rawCat = cleanSingleLine(item.category || item.class);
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
  const aboutExcerpt = truncateClean(store.aboutDescription || '', 130);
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
    const descExcerpt = truncateClean(item?.description || '', 120);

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
      `${categoryLabel} | ${storeTitle}`,
    ];
    if (descExcerpt) {
      copyLines.push('', descExcerpt);
    }
    copyLines.push('', `Detail lengkap: ${canonicalUrl}`);
    if (attribution.chatFooter) {
      copyLines.push(attribution.chatFooter);
    }
    const copyMessageText = copyLines.join('\n');

    const telegramText = `${itemName} (${priceLabel}) — ${storeTitle}${descExcerpt ? `\n${descExcerpt}` : ''}${attribution.chatFooter ? `\n${attribution.chatFooter}` : ''}`;
    const xBase = `${itemName} (${priceLabel}) dari ${storeTitle}`;
    const xText = truncateClean(
      attribution.chatFooter ? `${xBase} · ${attribution.chatFooter}` : xBase,
      210,
    );

    const nativeTextLines = [
      `${itemName} (${priceLabel}) — ${storeTitle}`,
      descExcerpt || 'Lihat detail lengkap dan informasi pemesanan melalui tautan berikut:',
    ];
    if (attribution.chatFooter) {
      nativeTextLines.push(attribution.chatFooter);
    }

    const storyCaption = `${itemName} — ${priceLabel} | ${storeTitle}\n${canonicalUrl}`;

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
        title: `${itemName} — ${storeTitle}`,
        text: nativeTextLines.join('\n'),
        url: canonicalUrl,
      },
      attribution,
    };
  }

  // Store Profile share templates
  const subtitle = storeSlogan || aboutExcerpt || 'Katalog digital resmi & informasi pemesanan.';
  const waLines: string[] = [`*${storeTitle}*`];
  if (storeSlogan) {
    waLines.push(storeSlogan);
  } else if (aboutExcerpt) {
    waLines.push(aboutExcerpt);
  }
  waLines.push(
    '',
    'Jelajahi koleksi lengkap, spesifikasi, dan informasi pemesanan resmi di sini:',
    canonicalUrl,
  );
  if (attribution.chatFooter) {
    waLines.push('', `_${attribution.chatFooter}_`);
  }
  const whatsappText = waLines.join('\n');

  const copyLines: string[] = [storeTitle];
  if (storeSlogan || aboutExcerpt) {
    copyLines.push(storeSlogan || aboutExcerpt);
  }
  copyLines.push('', `Buka katalog resmi: ${canonicalUrl}`);
  if (attribution.chatFooter) {
    copyLines.push(attribution.chatFooter);
  }
  const copyMessageText = copyLines.join('\n');

  const telegramText = `${storeTitle}${storeSlogan ? ` — ${storeSlogan}` : ''}\nJelajahi katalog resmi kami.${attribution.chatFooter ? `\n${attribution.chatFooter}` : ''}`;
  const xBase = `${storeTitle}${storeSlogan ? ` — ${storeSlogan}` : ' — Katalog Digital Resmi'}`;
  const xText = truncateClean(
    attribution.chatFooter ? `${xBase} · ${attribution.chatFooter}` : xBase,
    210,
  );

  const nativeTextLines = [
    storeTitle,
    storeSlogan || 'Jelajahi koleksi lengkap & informasi pemesanan resmi kami:',
  ];
  if (attribution.chatFooter) {
    nativeTextLines.push(attribution.chatFooter);
  }

  const storyCaption = `${storeTitle}${storeSlogan ? ` — ${storeSlogan}` : ''}\n${canonicalUrl}`;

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
      title: `${storeTitle} — Katalog Digital`,
      text: nativeTextLines.join('\n'),
      url: canonicalUrl,
    },
    attribution,
  };
}
