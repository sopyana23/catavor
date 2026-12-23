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

export function buildPurchaseActionCopy(
  productType?: string | null,
  rekberPartnerName?: string | null,
): PurchaseActionCopy {
  const pType = (productType || 'physical') as PurchaseProductType;
  const { rekberTitle, rekberSubtitle } = resolveRekberCopy(rekberPartnerName);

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
    return {
      type: 'automotive',
      shortLabel: 'WA Penjual',
      fullLabel: 'WA Langsung Penjual',
      modalTitle: 'Pilih Jalur Transaksi',
      modalSubtitle: 'Pilih jalur komunikasi resmi:',
      badgeText: 'Listing Otomotif',
      directActionTitle: 'WA Langsung Penjual',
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
