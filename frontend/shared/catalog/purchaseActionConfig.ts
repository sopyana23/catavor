export type PurchaseProductType =
  | 'physical'
  | 'food'
  | 'service'
  | 'digital'
  | 'fauna'
  | 'plant'
  | 'property'
  | 'automotive';

export interface PurchaseActionCopy {
  type: PurchaseProductType;
  shortLabel: string;
  fullLabel: string;
  modalTitle: string;
  modalSubtitle: string;
  badgeText: string;
  directActionTitle: string;
  directActionSubtitle: string;
  marketplaceTitle: string;
  marketplaceSubtitle: (count: number, names: string) => string;
  marketplaceSubmenuTitle: string;
  marketplaceSubmenuSubtitle: (count: number) => string;
  marketplaceSubmenuIntro: string;
  rekberTitle: string;
  rekberSubtitle: string;
}

export function resolveRekberCopy(rekberPartnerName?: string | null): {
  rekberTitle: string;
  rekberSubtitle: string;
} {
  const cleanPartner = String(rekberPartnerName || '').trim() || 'Rekber Syariah';
  const isDefaultSyariah = cleanPartner.toLowerCase() === 'rekber syariah';
  return {
    rekberTitle: `Order via ${cleanPartner}`,
    rekberSubtitle: isDefaultSyariah
      ? 'Gunakan rekening bersama syariah'
      : `Gunakan rekening bersama ${cleanPartner}`,
  };
}

export function formatMarketplacePlatformPreview(
  links: Array<{ platform?: string | null }>,
  maxVisible = 3,
): string {
  const names = (Array.isArray(links) ? links : [])
    .map((l) => String(l?.platform || '').trim())
    .filter(Boolean);
  if (names.length <= maxVisible) {
    return names.join(', ');
  }
  const head = names.slice(0, maxVisible).join(', ');
  const remaining = names.length - maxVisible;
  return `${head} +${remaining} lainnya`;
}

export function getMarketplaceCardLabel(
  platform: string,
  productType?: string | null,
): string {
  const cleanPlatform = String(platform || '').trim() || 'Toko Online';
  return productType === 'service' ? `Order di ${cleanPlatform}` : `Beli di ${cleanPlatform}`;
}

export interface PurchaseItemContext {
  transaction_type?: string | null;
  conservation_status?: string | null;
}

export function isItemRekberOptInEnabled(item: any): boolean {
  const pType = String(item?.product_type || '').toLowerCase();
  if (pType === 'property') return false;
  const detailedVal = item?.detailed_info?.enable_wa_rekber;
  if (detailedVal !== undefined && detailedVal !== null) {
    return Boolean(detailedVal);
  }
  const attrVal = item?.attributes?.enable_wa_rekber;
  if (attrVal !== undefined && attrVal !== null) {
    return Boolean(attrVal);
  }
  return pType !== 'automotive';
}

export interface PurchaseChannelLink {
  platform: string;
  url: string;
}

export interface PurchaseChannelState {
  normalizedLinks: PurchaseChannelLink[];
  visibleLinks: PurchaseChannelLink[];
  showDirectOption: boolean;
  showRekberOption: boolean;
  showMarketplaceOption: boolean;
  totalOptionCount: number;
  singleActionKind: 'direct_wa' | 'rekber' | 'marketplace' | null;
}

export function extractNormalizedPurchaseLinks(item: any): PurchaseChannelLink[] {
  const detailed = (item?.detailed_info && typeof item.detailed_info === 'object') ? item.detailed_info : {};
  const rawLinks = Array.isArray(detailed.purchase_links)
    ? detailed.purchase_links
    : [
        ...(detailed.shopee_url ? [{ platform: 'Shopee', url: detailed.shopee_url }] : []),
        ...(detailed.tokopedia_url ? [{ platform: 'Tokopedia', url: detailed.tokopedia_url }] : []),
        ...(detailed.lazada_url ? [{ platform: 'Lazada', url: detailed.lazada_url }] : []),
        ...(detailed.bukalapak_url ? [{ platform: 'Bukalapak', url: detailed.bukalapak_url }] : []),
        ...(detailed.custom_shop_url ? [{ platform: detailed.custom_shop_name || 'Marketplace', url: detailed.custom_shop_url }] : []),
      ];
  return rawLinks
    .map((l: any) => ({
      platform: String(l?.platform || '').trim(),
      url: String(l?.url || '').trim(),
    }))
    .filter((l: PurchaseChannelLink) => Boolean(l.platform && l.url));
}

export function resolvePurchaseChannelState(params: {
  item: any;
  settings?: any;
  platformSettings?: Record<string, any> | null;
  hasPhone: boolean;
}): PurchaseChannelState {
  const { item, settings, platformSettings, hasPhone } = params;
  const pType = String(item?.product_type || '').toLowerCase();
  const isProperty = pType === 'property';
  const isAutomotive = pType === 'automotive';
  const normalizedLinks = extractNormalizedPurchaseLinks(item);
  const visibleLinks = isAutomotive ? [] : normalizedLinks;

  const detailedDirect = item?.detailed_info?.enable_wa_direct;
  const attrDirect = item?.attributes?.enable_wa_direct;
  const isItemDirectEnabled = detailedDirect !== undefined && detailedDirect !== null
    ? Boolean(detailedDirect)
    : (attrDirect !== undefined && attrDirect !== null ? Boolean(attrDirect) : true);

  const showDirectOption = Boolean(hasPhone) && settings?.enable_wa_direct !== false && isItemDirectEnabled;
  const showRekberOption = !isProperty
    && Boolean(hasPhone)
    && settings?.enable_wa_rekber !== false
    && isItemRekberOptInEnabled(item)
    && String(platformSettings?.rekber_enabled ?? '1') !== '0';
  const showMarketplaceOption = visibleLinks.length > 0;

  const totalOptionCount = (showDirectOption ? 1 : 0) + (showRekberOption ? 1 : 0) + visibleLinks.length;
  let singleActionKind: 'direct_wa' | 'rekber' | 'marketplace' | null = null;
  if (totalOptionCount === 1) {
    if (showDirectOption) singleActionKind = 'direct_wa';
    else if (showRekberOption) singleActionKind = 'rekber';
    else if (visibleLinks.length === 1) singleActionKind = 'marketplace';
  }

  return {
    normalizedLinks,
    visibleLinks,
    showDirectOption,
    showRekberOption,
    showMarketplaceOption,
    totalOptionCount,
    singleActionKind,
  };
}

export function buildDirectWAMessageForItem(params: {
  item: any;
  storeTitle?: string | null;
  priceText: string;
  unit?: string;
  itemUrl?: string;
}): string {
  const { item, priceText, unit = 'Pcs', itemUrl } = params;
  const storeTitle = String(params.storeTitle || '').trim() || 'Catavor';
  const pType = String(item?.product_type || 'physical').toLowerCase();
  const urlLine = itemUrl ? `\nTautan: ${itemUrl}` : '';

  if (pType === 'automotive') {
    return buildAutomotiveDirectWAMessage(item, storeTitle, priceText, itemUrl);
  }
  if (pType === 'property') {
    const tx = item?.attributes?.transaction_type || 'Dijual';
    return `Halo *${storeTitle}*, saya tertarik dengan listing properti berikut:\n*${item?.name}* (${tx} - Harga: ${priceText})${urlLine}\n\nMohon info detail mengenai kelengkapan dokumen/legalitas serta ketersediaan jadwal untuk survey lokasi langsung. Terima kasih.`;
  }
  if (pType === 'service') {
    const sa = item?.attributes || {};
    const statusLower = String(item?.conservation_status || sa.conservation_status || '').trim().toLowerCase();
    const sParts = [
      sa.service_hours ? String(sa.service_hours) : '',
      sa.service_area ? String(sa.service_area) : '',
      sa.service_location ? String(sa.service_location) : '',
    ].filter(Boolean);
    const sInfo = sParts.length > 0 ? `\nInfo layanan: ${sParts.join(' \u2022 ')}` : '';
    if (statusLower === 'sedang disewa') {
      return `Halo *${storeTitle}*, saya tertarik menyewa unit/layanan berikut (saat ini berstatus *Sedang Disewa*):\n*${item?.name}* (Tarif: ${priceText})${sInfo}${urlLine}\n\nMohon info jadwal kosong berikutnya atau unit alternatif yang tersedia. Terima kasih.`;
    }
    if (statusLower === 'ter-booking' || statusLower === 'terbooking') {
      return `Halo *${storeTitle}*, saya tertarik dengan layanan/unit yang saat ini berstatus *Ter-Booking*:\n*${item?.name}* (Tarif: ${priceText})${sInfo}${urlLine}\n\nMohon info ketersediaan jadwal berikutnya atau opsi daftar tunggu. Terima kasih.`;
    }
    return `Halo *${storeTitle}*, saya tertarik untuk berkonsultasi & memesan layanan jasa berikut:\n*${item?.name}* (Tarif: ${priceText})${sInfo}${urlLine}\n\nBerikut ringkasan kebutuhan / kendala saya: [...]\nMohon info mengenai estimasi biaya dan ketersediaan jadwal. Terima kasih.`;
  }
  if (pType === 'food') {
    return `Halo *${storeTitle}*, saya ingin memesan menu kuliner berikut:\n*${item?.name}* (Harga: ${priceText} / ${unit})\n\nJumlah Pesanan: [1] ${unit}\nCatatan / Level Pedas / Varian: [...]\nAlamat Pengiriman (jika pesan antar): [...]${urlLine}\nMohon info ketersediaan menu dan total estimasi pengiriman. Terima kasih.`;
  }
  if (pType === 'digital') {
    return `Halo *${storeTitle}*, saya ingin membeli produk digital berlisensi resmi berikut:\n*${item?.name}* (Harga: ${priceText})${urlLine}\n\nMohon instruksi pembayaran dan link pengiriman file digital resminya. Terima kasih.`;
  }
  if (pType === 'fauna') {
    return `Halo *${storeTitle}*, saya tertarik membeli / mengadopsi hewan berikut:\n*${item?.name}* (Harga: ${priceText})${urlLine}\n\nMohon info ketersediaan, kondisi kesehatan, dan opsi pengiriman bergaransi hidup. Terima kasih.`;
  }
  if (pType === 'plant') {
    return `Halo *${storeTitle}*, saya tertarik membeli tanaman berikut:\n*${item?.name}* (Harga: ${priceText})${urlLine}\n\nMohon info ketersediaan, kesegaran tanaman, dan opsi packing aman. Terima kasih.`;
  }
  return `Halo *${storeTitle}*, saya tertarik untuk membeli *${item?.name}* (Harga: ${priceText}) secara langsung.${urlLine}`;
}

export function buildAutomotiveDirectWAMessage(
  item: any,
  storeTitle: string,
  priceText: string,
  itemUrl?: string,
): string {
  const a = (item?.attributes && typeof item.attributes === 'object') ? item.attributes : {};
  const txType = String(a.transaction_type || '').trim().toLowerCase();
  const status = String(item?.conservation_status || a.conservation_status || '').trim().toLowerCase();
  const infoParts = [
    a.year ? `Tahun ${a.year}` : '',
    a.rental_scheme ? String(a.rental_scheme) : '',
    a.transmission ? String(a.transmission) : '',
    a.mileage_km !== undefined && a.mileage_km !== null && String(a.mileage_km).trim() !== ''
      ? `${Number(String(a.mileage_km).replace(/\D/g, '')).toLocaleString('id-ID')} km`
      : '',
    a.vehicle_location ? String(a.vehicle_location) : '',
  ].filter(Boolean);
  const specLine = infoParts.length > 0 ? `\nInfo unit: ${infoParts.join(' \u2022 ')}` : '';
  const urlLine = itemUrl ? `\nTautan: ${itemUrl}` : '';
  const name = item?.name || 'Unit Otomotif';

  if (status === 'terjual') {
    return `Halo *${storeTitle}*, saya melihat unit berikut sudah berstatus *Terjual*:\n*${name}* (Harga referensi: ${priceText})${specLine}${urlLine}\n\nApakah ada stok atau unit serupa lainnya yang tersedia? Terima kasih.`;
  }
  if (status === 'ter-booking' || status === 'terbooking') {
    return `Halo *${storeTitle}*, saya tertarik dengan unit yang saat ini berstatus *Ter-Booking*:\n*${name}* (Harga: ${priceText})${specLine}${urlLine}\n\nMohon info status terbarunya atau opsi daftar tunggu jika batal. Terima kasih.`;
  }
  if (status === 'disewakan') {
    return `Halo *${storeTitle}*, saya tertarik menyewa unit berikut (saat ini sedang *Disewakan*):\n*${name}* (Tarif: ${priceText})${specLine}${urlLine}\n\nMohon info jadwal kosong berikutnya atau unit alternatif yang tersedia. Terima kasih.`;
  }
  if (txType.includes('sewa') || txType.includes('rental')) {
    return `Halo *${storeTitle}*, saya ingin menyewa unit berikut:\n*${name}* (Tarif: ${priceText})${specLine}${urlLine}\n\nRencana tanggal & durasi sewa: [...]\nMohon info ketersediaan jadwal, syarat sewa, dan total biaya. Terima kasih.`;
  }
  if (txType.includes('indent') || txType.includes('pre-order')) {
    return `Halo *${storeTitle}*, saya tertarik memesan (indent / pre-order) unit berikut:\n*${name}* (Harga: ${priceText})${specLine}${urlLine}\n\nMohon info estimasi waktu kedatangan unit dan ketentuan DP. Terima kasih.`;
  }
  if (txType.includes('over kredit')) {
    return `Halo *${storeTitle}*, saya tertarik dengan penawaran *Over Kredit* unit berikut:\n*${name}* (Harga over kredit: ${priceText})${specLine}${urlLine}\n\nMohon info sisa tenor, angsuran per bulan, dan prosedur balik nama. Terima kasih.`;
  }
  return `Halo *${storeTitle}*, saya tertarik dengan unit otomotif berikut:\n*${name}* (Harga: ${priceText})${specLine}${urlLine}\n\nMohon info ketersediaan, detail kondisi, dan jadwal cek unit langsung. Terima kasih.`;
}

export function buildPurchaseActionCopy(
  productType?: string | null,
  rekberPartnerName?: string | null,
  itemContext?: PurchaseItemContext | null,
): PurchaseActionCopy {
  const pType = (productType || 'physical') as PurchaseProductType;
  const { rekberTitle, rekberSubtitle } = resolveRekberCopy(rekberPartnerName);
  const cleanPartner = String(rekberPartnerName || '').trim() || 'Rekber Syariah';

  if (pType === 'property') {
    return {
      type: 'property',
      shortLabel: 'Hubungi Agen',
      fullLabel: 'Hubungi Agen / Survey',
      modalTitle: 'Hubungi & Survey',
      modalSubtitle: 'Pilih jalur komunikasi langsung:',
      badgeText: 'Listing Properti',
      directActionTitle: 'Chat via WhatsApp',
      directActionSubtitle: 'Jadwal survey & info legalitas',
      marketplaceTitle: 'Buka di Portal Properti',
      marketplaceSubtitle: (count: number, names: string) => `${count} portal (${names})`,
      marketplaceSubmenuTitle: 'Pilih Portal Properti',
      marketplaceSubmenuSubtitle: (count: number) => `${count} portal tersedia`,
      marketplaceSubmenuIntro: 'Pilih portal properti tujuan Anda:',
      rekberTitle,
      rekberSubtitle,
    };
  }

  if (pType === 'automotive') {
    const txLower = String(itemContext?.transaction_type || '').trim().toLowerCase();
    const statusLower = String(itemContext?.conservation_status || '').trim().toLowerCase();

    if (statusLower === 'terjual') {
      return {
        type: 'automotive',
        shortLabel: 'Tanya Serupa',
        fullLabel: 'Tanya Unit Serupa',
        modalTitle: 'Unit Sudah Terjual',
        modalSubtitle: 'Unit ini sudah terjual. Hubungi penjual untuk info stok atau unit serupa:',
        badgeText: 'Sudah Terjual',
        directActionTitle: 'Tanya Unit Serupa via WA',
        directActionSubtitle: 'Cek rekomendasi & stok unit lain',
        marketplaceTitle: '',
        marketplaceSubtitle: () => '',
        marketplaceSubmenuTitle: '',
        marketplaceSubmenuSubtitle: () => '',
        marketplaceSubmenuIntro: '',
        rekberTitle,
        rekberSubtitle,
      };
    }

    if (statusLower === 'ter-booking' || statusLower === 'terbooking') {
      return {
        type: 'automotive',
        shortLabel: 'Tanya Status',
        fullLabel: 'Tanya Status Unit',
        modalTitle: 'Unit Sedang Ter-Booking',
        modalSubtitle: 'Unit ini sedang dalam proses booking. Hubungi penjual untuk info terbaru:',
        badgeText: 'Ter-Booking',
        directActionTitle: 'Tanya Status via WA',
        directActionSubtitle: 'Cek status booking atau antre unit',
        marketplaceTitle: '',
        marketplaceSubtitle: () => '',
        marketplaceSubmenuTitle: '',
        marketplaceSubmenuSubtitle: () => '',
        marketplaceSubmenuIntro: '',
        rekberTitle,
        rekberSubtitle,
      };
    }

    if (statusLower === 'disewakan') {
      return {
        type: 'automotive',
        shortLabel: 'Tanya Jadwal',
        fullLabel: 'Tanya Jadwal Kosong',
        modalTitle: 'Unit Sedang Disewakan',
        modalSubtitle: 'Unit ini sedang dalam masa sewa. Cek jadwal kosong berikutnya:',
        badgeText: 'Sedang Disewakan',
        directActionTitle: 'Cek Jadwal via WA',
        directActionSubtitle: 'Tanya tanggal kosong & unit alternatif',
        marketplaceTitle: '',
        marketplaceSubtitle: () => '',
        marketplaceSubmenuTitle: '',
        marketplaceSubmenuSubtitle: () => '',
        marketplaceSubmenuIntro: '',
        rekberTitle,
        rekberSubtitle,
      };
    }

    if (txLower.includes('sewa') || txLower.includes('rental')) {
      return {
        type: 'automotive',
        shortLabel: 'Sewa Unit',
        fullLabel: 'Sewa Sekarang',
        modalTitle: 'Pilih Jalur Penyewaan',
        modalSubtitle: 'Pilih jalur pemesanan sewa unit:',
        badgeText: 'Sewa Otomotif',
        directActionTitle: 'Sewa via WhatsApp',
        directActionSubtitle: 'Tanya jadwal, syarat & tarif sewa',
        marketplaceTitle: '',
        marketplaceSubtitle: () => '',
        marketplaceSubmenuTitle: '',
        marketplaceSubmenuSubtitle: () => '',
        marketplaceSubmenuIntro: '',
        rekberTitle: `Sewa via ${cleanPartner}`,
        rekberSubtitle,
      };
    }

    if (txLower.includes('indent') || txLower.includes('pre-order')) {
      return {
        type: 'automotive',
        shortLabel: 'Pesan Indent',
        fullLabel: 'Pesan / Tanya Indent',
        modalTitle: 'Pilih Jalur Pemesanan Indent',
        modalSubtitle: 'Pilih jalur komunikasi pemesanan indent:',
        badgeText: 'Indent / Pre-Order',
        directActionTitle: 'Tanya Indent via WA',
        directActionSubtitle: 'Cek estimasi tiba & ketentuan DP',
        marketplaceTitle: '',
        marketplaceSubtitle: () => '',
        marketplaceSubmenuTitle: '',
        marketplaceSubmenuSubtitle: () => '',
        marketplaceSubmenuIntro: '',
        rekberTitle: `Indent via ${cleanPartner}`,
        rekberSubtitle,
      };
    }

    if (txLower.includes('over kredit')) {
      return {
        type: 'automotive',
        shortLabel: 'Over Kredit',
        fullLabel: 'Tanya Over Kredit',
        modalTitle: 'Pilih Jalur Over Kredit',
        modalSubtitle: 'Pilih jalur komunikasi untuk proses over kredit:',
        badgeText: 'Over Kredit',
        directActionTitle: 'WA Langsung Penjual / Dealer',
        directActionSubtitle: 'Tanya sisa tenor, cicilan & balik nama',
        marketplaceTitle: '',
        marketplaceSubtitle: () => '',
        marketplaceSubmenuTitle: '',
        marketplaceSubmenuSubtitle: () => '',
        marketplaceSubmenuIntro: '',
        rekberTitle,
        rekberSubtitle,
      };
    }

    return {
      type: 'automotive',
      shortLabel: 'Pesan / Tanya',
      fullLabel: 'Pesan / Tanya Unit',
      modalTitle: 'Pilih Jalur Transaksi',
      modalSubtitle: 'Pilih jalur komunikasi resmi dengan penjual/dealer:',
      badgeText: 'Listing Otomotif',
      directActionTitle: 'WA Langsung Penjual / Dealer',
      directActionSubtitle: 'Tanya unit, cek langsung & negosiasi',
      marketplaceTitle: '',
      marketplaceSubtitle: () => '',
      marketplaceSubmenuTitle: '',
      marketplaceSubmenuSubtitle: () => '',
      marketplaceSubmenuIntro: '',
      rekberTitle,
      rekberSubtitle,
    };
  }

  if (pType === 'food') {
    return {
      type: 'food',
      shortLabel: 'Pesan Menu',
      fullLabel: 'Pesan Sekarang',
      modalTitle: 'Pilih Metode Pemesanan',
      modalSubtitle: 'Pilih jalur pemesanan resmi:',
      badgeText: 'Menu Kuliner',
      directActionTitle: 'Pesan via WhatsApp',
      directActionSubtitle: 'Kirim pesanan & alamat antar',
      marketplaceTitle: 'Pesan via Toko Online',
      marketplaceSubtitle: (count: number, names: string) => `${count} toko online (${names})`,
      marketplaceSubmenuTitle: 'Pilih Toko Online',
      marketplaceSubmenuSubtitle: (count: number) => `${count} toko online tersedia`,
      marketplaceSubmenuIntro: 'Pilih toko online tujuan Anda:',
      rekberTitle,
      rekberSubtitle,
    };
  }

  if (pType === 'service') {
    const statusLower = String(itemContext?.conservation_status || '').trim().toLowerCase();
    if (statusLower === 'sedang disewa') {
      return {
        type: 'service',
        shortLabel: 'Tanya Jadwal',
        fullLabel: 'Tanya Jadwal Kosong',
        modalTitle: 'Unit Sedang Disewa',
        modalSubtitle: 'Unit sedang dalam masa sewa. Hubungi penyedia untuk jadwal berikutnya atau alternatif:',
        badgeText: 'Sedang Disewa',
        directActionTitle: 'Tanya Jadwal via WA',
        directActionSubtitle: 'Cek jadwal kosong & unit alternatif',
        marketplaceTitle: 'Order via Platform Online',
        marketplaceSubtitle: (count: number, names: string) => `${count} platform (${names})`,
        marketplaceSubmenuTitle: 'Pilih Platform Layanan',
        marketplaceSubmenuSubtitle: (count: number) => `${count} platform tersedia`,
        marketplaceSubmenuIntro: 'Pilih platform tujuan Anda:',
        rekberTitle,
        rekberSubtitle,
      };
    }
    if (statusLower === 'ter-booking' || statusLower === 'terbooking') {
      return {
        type: 'service',
        shortLabel: 'Tanya Status',
        fullLabel: 'Tanya Status Jadwal',
        modalTitle: 'Jadwal / Unit Ter-Booking',
        modalSubtitle: 'Jadwal atau unit sudah dipesan sementara. Cek status atau daftar tunggu:',
        badgeText: 'Ter-Booking',
        directActionTitle: 'Tanya Status via WA',
        directActionSubtitle: 'Cek status terbaru & daftar tunggu',
        marketplaceTitle: 'Order via Platform Online',
        marketplaceSubtitle: (count: number, names: string) => `${count} platform (${names})`,
        marketplaceSubmenuTitle: 'Pilih Platform Layanan',
        marketplaceSubmenuSubtitle: (count: number) => `${count} platform tersedia`,
        marketplaceSubmenuIntro: 'Pilih platform tujuan Anda:',
        rekberTitle,
        rekberSubtitle,
      };
    }
    return {
      type: 'service',
      shortLabel: 'Pesan Jasa',
      fullLabel: 'Pesan Layanan',
      modalTitle: 'Pilih Metode Pemesanan',
      modalSubtitle: 'Pilih jalur pemesanan jasa:',
      badgeText: 'Layanan Jasa',
      directActionTitle: 'Booking via WhatsApp',
      directActionSubtitle: 'Konsultasi kebutuhan & jadwal',
      marketplaceTitle: 'Order via Platform Online',
      marketplaceSubtitle: (count: number, names: string) => `${count} platform (${names})`,
      marketplaceSubmenuTitle: 'Pilih Platform Layanan',
      marketplaceSubmenuSubtitle: (count: number) => `${count} platform tersedia`,
      marketplaceSubmenuIntro: 'Pilih platform tujuan Anda:',
      rekberTitle,
      rekberSubtitle,
    };
  }

  if (pType === 'digital') {
    return {
      type: 'digital',
      shortLabel: 'Beli & Unduh',
      fullLabel: 'Beli File Digital',
      modalTitle: 'Pilih Metode Pembelian',
      modalSubtitle: 'Pilih jalur pembelian file digital:',
      badgeText: 'Item Digital',
      directActionTitle: 'Beli via WhatsApp',
      directActionSubtitle: 'Invoice & tautan unduh resmi',
      marketplaceTitle: 'Beli via Toko Online',
      marketplaceSubtitle: (count: number, names: string) => `${count} platform (${names})`,
      marketplaceSubmenuTitle: 'Pilih Toko Online',
      marketplaceSubmenuSubtitle: (count: number) => `${count} platform tersedia`,
      marketplaceSubmenuIntro: 'Pilih toko online tujuan Anda:',
      rekberTitle,
      rekberSubtitle,
    };
  }

  if (pType === 'fauna') {
    return {
      type: 'fauna',
      shortLabel: 'Beli / Adopsi',
      fullLabel: 'Beli / Adopsi Sekarang',
      modalTitle: 'Pilih Metode Pembelian',
      modalSubtitle: 'Pilih jalur transaksi resmi:',
      badgeText: 'Hewan Peliharaan',
      directActionTitle: 'Beli via WhatsApp',
      directActionSubtitle: 'Tanya kondisi & pengiriman',
      marketplaceTitle: 'Beli via Toko Online',
      marketplaceSubtitle: (count: number, names: string) => `${count} toko online (${names})`,
      marketplaceSubmenuTitle: 'Pilih Toko Online',
      marketplaceSubmenuSubtitle: (count: number) => `${count} toko online tersedia`,
      marketplaceSubmenuIntro: 'Pilih toko online tujuan Anda:',
      rekberTitle,
      rekberSubtitle,
    };
  }

  if (pType === 'plant') {
    return {
      type: 'plant',
      shortLabel: 'Beli Sekarang',
      fullLabel: 'Beli Sekarang',
      modalTitle: 'Pilih Metode Pembelian',
      modalSubtitle: 'Pilih jalur transaksi resmi:',
      badgeText: 'Tanaman',
      directActionTitle: 'Beli via WhatsApp',
      directActionSubtitle: 'Tanya stok & packing aman',
      marketplaceTitle: 'Beli via Toko Online',
      marketplaceSubtitle: (count: number, names: string) => `${count} toko online (${names})`,
      marketplaceSubmenuTitle: 'Pilih Toko Online',
      marketplaceSubmenuSubtitle: (count: number) => `${count} toko online tersedia`,
      marketplaceSubmenuIntro: 'Pilih toko online tujuan Anda:',
      rekberTitle,
      rekberSubtitle,
    };
  }

  return {
    type: 'physical',
    shortLabel: 'Beli Sekarang',
    fullLabel: 'Beli Sekarang',
    modalTitle: 'Pilih Metode Pembelian',
    modalSubtitle: 'Pilih jalur pembelian resmi:',
    badgeText: 'Item Fisik',
    directActionTitle: 'Beli via WhatsApp',
    directActionSubtitle: 'Chat langsung untuk pemesanan',
    marketplaceTitle: 'Beli via Toko Online',
    marketplaceSubtitle: (count: number, names: string) => `${count} toko online (${names})`,
    marketplaceSubmenuTitle: 'Pilih Toko Online',
    marketplaceSubmenuSubtitle: (count: number) => `${count} toko online tersedia`,
    marketplaceSubmenuIntro: 'Pilih toko online tujuan Anda:',
    rekberTitle,
    rekberSubtitle,
  };
}
