import { Download, MessageCircle, ShieldCheck, ShoppingBag, ShoppingCart, Utensils } from 'lucide-react';
import type { ItemCategoryType } from '../constants/catalogDomainConstants';

export function getItemActionConfig(item: any) {
  const pType = (item?.product_type || 'physical') as ItemCategoryType;
  
  if (pType === 'property') {
    return {
      type: 'property',
      shortLabel: 'Hubungi Agen',
      fullLabel: 'Hubungi Agen / Janji Survey',
      Icon: MessageCircle,
      modalTitle: 'Pilih Jalur Komunikasi & Survey',
      modalSubtitle: 'Pilih jalur komunikasi langsung dengan agen / pemilik properti:',
      badgeText: 'Listing Properti',
      directActionTitle: 'Chat WA (Janji Survey & Konsultasi)',
      directActionSubtitle: 'Hubungi langsung untuk jadwal survey lokasi & info legalitas',
      marketplaceTitle: 'Buka di Portal / Marketplace Properti',
      marketplaceSubtitle: (count: number, names: string) => `Tersedia di ${count} platform (${names})`,
      rekberTitle: 'Escrow / Rekber Syariah Properti',
      rekberSubtitle: 'Gunakan Rekber Syariah untuk jaminan transaksi properti yang aman'
    };
  }

  if (pType === 'food') {
    return {
      type: 'food',
      shortLabel: 'Pesan Menu',
      fullLabel: 'Pesan Sekarang / Order Menu',
      Icon: Utensils,
      modalTitle: 'Pilih Jalur Pemesanan Kuliner',
      modalSubtitle: 'Pilih jalur pemesanan menu kuliner & katering resmi kami:',
      badgeText: 'Menu Kuliner',
      directActionTitle: 'Pesan Antar / Order via WhatsApp',
      directActionSubtitle: 'Kirim daftar pesanan, varian rasa, dan alamat pengantaran',
      marketplaceTitle: 'Pesan via Online Food / Marketplace',
      marketplaceSubtitle: (count: number, names: string) => `Tersedia di ${count} outlet online (${names})`,
      rekberTitle: 'Order via Rekber Syariah (Katering / Frozen)',
      rekberSubtitle: 'Gunakan Rekening Bersama Syariah (Aman untuk pesanan katering/frozen)'
    };
  }

  if (pType === 'service') {
    return {
      type: 'service',
      shortLabel: 'Pesan Jasa',
      fullLabel: 'Pesan Layanan / Booking Jasa',
      Icon: ShieldCheck,
      modalTitle: 'Pilih Jalur Pemesanan Jasa',
      modalSubtitle: 'Pilih jalur transaksi yang paling aman dan nyaman untuk layanan ini:',
      badgeText: 'Layanan Jasa',
      directActionTitle: 'Chat WA (Konsultasi & Booking Langsung)',
      directActionSubtitle: 'Konsultasikan kebutuhan, estimasi pengerjaan, & jadwal',
      marketplaceTitle: 'Order via Platform Freelance Pihak Ketiga',
      marketplaceSubtitle: (count: number, names: string) => `Tersedia di ${count} platform (${names})`,
      rekberTitle: 'Pesan via Rekber Syariah (Escrow Aman)',
      rekberSubtitle: 'Dana ditahan di rekening penampung syariah sampai pengerjaan tuntas & terverifikasi'
    };
  }

  if (pType === 'digital') {
    return {
      type: 'digital',
      shortLabel: 'Beli & Unduh',
      fullLabel: 'Beli & Dapatkan File Digital',
      Icon: Download,
      modalTitle: 'Pilih Metode Pembelian File Digital',
      modalSubtitle: 'Pilih metode pembayaran resmi untuk pengiriman instan file digital:',
      badgeText: 'Item Digital',
      directActionTitle: 'Chat WA (Pembelian & Kirim File)',
      directActionSubtitle: 'Dapatkan invoice pembayaran dan tautan download file berlisensi resmi',
      marketplaceTitle: 'Beli via Toko Online / Marketplace Digital',
      marketplaceSubtitle: (count: number, names: string) => `Tersedia di ${count} platform digital (${names})`,
      rekberTitle: 'Transaksi via Rekber Syariah',
      rekberSubtitle: 'Dana aman di rekening bersama sampai file diterima & terverifikasi'
    };
  }

  if (pType === 'fauna') {
    return {
      type: 'fauna',
      shortLabel: 'Beli / Adopsi',
      fullLabel: 'Beli / Adopsi Hewan Sekarang',
      Icon: ShoppingBag,
      modalTitle: 'Pilih Jalur Transaksi Hewan',
      modalSubtitle: 'Pilih metode transaksi resmi dan aman untuk hewan ini:',
      badgeText: 'Hewan Peliharaan',
      directActionTitle: 'Chat WA (Tanya Hewan & Pembelian)',
      directActionSubtitle: 'Tanyakan kondisi kesehatan, legalitas, serta garansi pengiriman',
      marketplaceTitle: 'Beli via Toko Online / Marketplace',
      marketplaceSubtitle: (count: number, names: string) => `Tersedia di ${count} toko (${names})`,
      rekberTitle: 'Chat WA & Rekber Syariah (Sangat Aman)',
      rekberSubtitle: 'Gunakan Rekening Bersama Syariah (Proteksi dana hingga hewan tiba hidup & sehat)'
    };
  }

  if (pType === 'plant') {
    return {
      type: 'plant',
      shortLabel: 'Beli Sekarang',
      fullLabel: 'Beli Tanaman Sekarang',
      Icon: ShoppingCart,
      modalTitle: 'Pilih Jalur Pembelian Tanaman',
      modalSubtitle: 'Pilih metode transaksi resmi dan aman untuk tanaman ini:',
      badgeText: 'Tanaman',
      directActionTitle: 'Chat WA (Tanya Tanaman & Pembelian)',
      directActionSubtitle: 'Tanyakan ketersediaan bibit, kondisi segar, dan opsi packing aman',
      marketplaceTitle: 'Beli via Toko Online / Marketplace',
      marketplaceSubtitle: (count: number, names: string) => `Tersedia di ${count} toko (${names})`,
      rekberTitle: 'Chat WA & Rekber Syariah (Sangat Aman)',
      rekberSubtitle: 'Gunakan Rekening Bersama Syariah (Proteksi dana hingga tanaman tiba segar & aman)'
    };
  }

  // Default: physical
  return {
    type: 'physical',
    shortLabel: 'Beli Sekarang',
    fullLabel: 'Beli Sekarang / Pilih Pembelian',
    Icon: ShoppingCart,
    modalTitle: 'Pilih Metode Pembelian Item',
    modalSubtitle: 'Pilih metode transaksi resmi kami:',
    badgeText: 'Item Fisik',
    directActionTitle: 'Chat WA (Transaksi Langsung)',
    directActionSubtitle: 'Konsultasi ketersediaan barang dan kirim format order',
    marketplaceTitle: 'Beli via Online Shop / Marketplace',
    marketplaceSubtitle: (count: number, names: string) => `Tersedia di ${count} toko (${names})`,
    rekberTitle: 'Chat WA & Rekber Syariah',
    rekberSubtitle: 'Gunakan Rekening Bersama Syariah (Sangat Aman)'
  };
}
