import { normalizeQuickWANumber } from '../../../shared/whatsapp/quickStoreWhatsApp';
import { formatPriceWithUnit } from '../../../shared/catalog/measurementHelpers';
import React from 'react';
import {
  MessageCircle,
  Utensils,
  ShieldCheck,
  Download,
  ShoppingBag,
  ShoppingCart,
  Lock,
  Heart,
  Truck,
  Sparkles,
  Star,
  Compass,
} from 'lucide-react';
import { cleanEmoji } from './tabletAboutHelpers';
import {
  buildPurchaseActionCopy,
  formatMarketplacePlatformPreview,
  getMarketplaceCardLabel,
} from '../../../shared/catalog/purchaseActionConfig';

export { formatMarketplacePlatformPreview, getMarketplaceCardLabel };

export const getCleanDomain = (rawUrl?: string): string => {
  if (!rawUrl) return 'rekbersyariah.com';
  try {
    const u = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    return u.hostname || 'rekbersyariah.com';
  } catch {
    return rawUrl.replace(/^https?:\/\//i, '').split('/')[0] || 'rekbersyariah.com';
  }
};

export interface NormalizedPurchaseLink {
  platform: string;
  url: string;
}

export function getNormalizedPurchaseLinks(item: any): NormalizedPurchaseLink[] {
  const rawLinks = item?.detailed_info?.purchase_links || [
    ...(item?.detailed_info?.shopee_url ? [{ platform: 'Shopee', url: item.detailed_info.shopee_url }] : []),
    ...(item?.detailed_info?.tokopedia_url ? [{ platform: 'Tokopedia', url: item.detailed_info.tokopedia_url }] : []),
    ...(item?.detailed_info?.lazada_url ? [{ platform: 'Lazada', url: item.detailed_info.lazada_url }] : []),
    ...(item?.detailed_info?.bukalapak_url ? [{ platform: 'Bukalapak', url: item.detailed_info.bukalapak_url }] : []),
    ...(item?.detailed_info?.custom_shop_url
      ? [{ platform: item.detailed_info.custom_shop_name || 'Marketplace', url: item.detailed_info.custom_shop_url }]
      : []),
  ];
  if (!Array.isArray(rawLinks)) return [];
  return rawLinks.filter((link: any) => Boolean(link?.platform && String(link.url || '').trim()));
}

export function generateRekberMessage(
  product: any,
  shopSettings: any,
  pSettings: Record<string, any>,
  formatPrice: (num: number) => string,
): string {
  const pType = (product?.product_type || 'physical') as string;
  const storeTitle = shopSettings?.store_title || 'Catavor';
  const prodName = product?.name || 'Item';
  const prodPrice = formatPriceWithUnit(Number(product?.price || 0), product?.attributes?.price_unit, formatPrice);
  const rekberUrl = pSettings?.rekber_website_url || 'https://rekbersyariah.com';
  const rekberDomain = getCleanDomain(rekberUrl);
  const rekberWA = String(pSettings?.rekber_wa_number || '62811220227').trim();
  const cleanWA = normalizeQuickWANumber(rekberWA) || '62811220227';
  const waLink = `https://wa.me/${cleanWA}`;
  const waSection = ` atau hubungi WhatsApp Admin Rekber Syariah di *+${cleanWA}* agar dapat dibuatkan grup transaksi bersama`;

  const typeLabels: Record<string, string> = {
    physical: 'Barang Fisik',
    food: 'Menu Kuliner',
    digital: 'Item Digital',
    service: 'Layanan Jasa',
    plant: 'Tanaman',
    fauna: 'Hewan',
    property: 'Properti',
    automotive: 'Otomotif',
  };
  const itemTypeLabel = typeLabels[pType] || 'Item';

  let template = '';
  if (pType === 'food') {
    template = pSettings?.rekber_template_food || '';
  } else if (pType === 'digital') {
    template = pSettings?.rekber_template_digital || '';
  } else if (pType === 'service') {
    template = pSettings?.rekber_template_service || '';
  } else if (pType === 'plant') {
    template = pSettings?.rekber_template_plant || '';
  } else if (pType === 'fauna') {
    template = pSettings?.rekber_template_fauna || '';
  } else {
    template = pSettings?.rekber_template_physical || pSettings?.rekber_template_general || '';
  }

  if (!template) {
    if (pType === 'food') {
      template = `Halo *{store_title}*, saya ingin memesan menu kuliner berikut:

*Menu:* {item_name}
*Harga:* {item_price}

Saya ingin bertransaksi secara aman menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})*.

Mohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.

Terima kasih.`;
    } else if (pType === 'digital') {
      template = `Halo *{store_title}*, saya ingin membeli item digital berikut:

*Item:* {item_name}
*Harga:* {item_price}

Saya ingin bertransaksi menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})* agar file dan lisensi terlindungi secara aman.

Mohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.

Terima kasih.`;
    } else if (pType === 'service') {
      template = `Halo *{store_title}*, saya ingin memesan layanan jasa berikut:

*Layanan:* {item_name}
*Tarif:* {item_price}

Saya ingin bertransaksi menggunakan perlindungan escrow *Rekening Bersama Syariah ({rekber_website_domain})* agar dana aman selama masa pengerjaan.

Mohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.

Terima kasih.`;
    } else if (pType === 'plant') {
      template = `Halo *{store_title}*, saya ingin membeli tanaman berikut:

*Tanaman:* {item_name}
*Harga:* {item_price}

Saya ingin bertransaksi menggunakan perlindungan *Rekening Bersama Syariah ({rekber_website_domain})* agar dana aman hingga tanaman tiba dalam kondisi segar.

Mohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.

Terima kasih.`;
    } else if (pType === 'fauna') {
      template = `Halo *{store_title}*, saya berminat membeli / mengadopsi hewan berikut:

*Hewan:* {item_name}
*Harga:* {item_price}

Saya ingin bertransaksi menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})* dengan proteksi garansi hidup & kesehatan saat tiba.

Mohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.

Terima kasih.`;
    } else {
      template = `Halo *{store_title}*, saya berminat membeli produk berikut:

*Produk:* {item_name}
*Harga:* {item_price}

Saya ingin bertransaksi secara aman menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})*.

Mohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.

Terima kasih.`;
    }
  }

  const cleanTemplate = cleanEmoji(template).replace(/^[ \t]+/gm, '');

  return cleanTemplate
    .replace(/{store_title}/g, storeTitle)
    .replace(/{item_name}/g, prodName)
    .replace(/{product_name}/g, prodName)
    .replace(/{item_price}/g, prodPrice)
    .replace(/{product_price}/g, prodPrice)
    .replace(/{item_type_label}/g, itemTypeLabel)
    .replace(/{rekber_website_url}/g, rekberUrl)
    .replace(/{rekber_website_domain}/g, rekberDomain)
    .replace(/{rekber_wa_number}/g, cleanWA)
    .replace(/{rekber_wa_link}/g, waLink)
    .replace(/{rekber_wa_section}/g, waSection);
}

const TABLET_ACTION_ICONS = {
  property: MessageCircle,
  automotive: MessageCircle,
  food: Utensils,
  service: ShieldCheck,
  digital: Download,
  fauna: ShoppingBag,
  plant: ShoppingCart,
  physical: ShoppingCart,
} as const;

export function getItemActionConfig(item: any, rekberPartnerName?: string | null) {
  const copy = buildPurchaseActionCopy(item?.product_type, rekberPartnerName, {
    transaction_type: item?.attributes?.transaction_type,
    conservation_status: item?.conservation_status || item?.attributes?.conservation_status,
  });
  return {
    ...copy,
    Icon: TABLET_ACTION_ICONS[copy.type] || ShoppingCart,
  };
}

export const renderAboutIcon = (key: string, size = 20, color = 'var(--primary)') => {
  switch (key) {
    case 'shield':
      return <ShieldCheck size={size} style={{ color }} />;
    case 'lock':
      return <Lock size={size} style={{ color }} />;
    case 'message':
      return <MessageCircle size={size} style={{ color }} />;
    case 'heart':
      return <Heart size={size} style={{ color }} />;
    case 'truck':
      return <Truck size={size} style={{ color }} />;
    case 'sparkles':
      return <Sparkles size={size} style={{ color }} />;
    case 'star':
      return <Star size={size} style={{ color }} />;
    case 'compass':
      return <Compass size={size} style={{ color }} />;
    default:
      return <Compass size={size} style={{ color }} />;
  }
};
