import type { TabletSelectOption } from '../components/TabletCustomSelect';
import { paymentChannel, formatGatewayResponse } from '../../../shared/finance/paymentChannel';
import { resolveStoreDisplayWhatsApp } from '../../../shared/whatsapp/quickStoreWhatsApp';

export const REKBER_FACTORY_DEFAULTS: Record<string, string> = {
  rekber_template_physical: "Halo *{store_title}*, saya berminat membeli produk berikut:\n\n*Produk:* {item_name}\n*Harga:* {item_price}\n\nSaya ingin bertransaksi secara aman menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})*.\n\nMohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.\n\nTerima kasih.",
  rekber_template_general: "Halo *{store_title}*, saya berminat membeli produk berikut:\n\n*Produk:* {item_name}\n*Harga:* {item_price}\n\nSaya ingin bertransaksi secara aman menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})*.\n\nMohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.\n\nTerima kasih.",
  rekber_template_food: "Halo *{store_title}*, saya ingin memesan menu kuliner berikut:\n\n*Menu:* {item_name}\n*Harga:* {item_price}\n\nSaya ingin bertransaksi secara aman menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})*.\n\nMohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.\n\nTerima kasih.",
  rekber_template_digital: "Halo *{store_title}*, saya ingin membeli item digital berikut:\n\n*Item:* {item_name}\n*Harga:* {item_price}\n\nSaya ingin bertransaksi menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})* agar file dan lisensi terlindungi secara aman.\n\nMohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.\n\nTerima kasih.",
  rekber_template_service: "Halo *{store_title}*, saya ingin memesan layanan jasa berikut:\n\n*Layanan:* {item_name}\n*Tarif:* {item_price}\n\nSaya ingin bertransaksi menggunakan perlindungan escrow *Rekening Bersama Syariah ({rekber_website_domain})* agar dana aman selama masa pengerjaan.\n\nMohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.\n\nTerima kasih.",
  rekber_template_plant: "Halo *{store_title}*, saya ingin membeli tanaman berikut:\n\n*Tanaman:* {item_name}\n*Harga:* {item_price}\n\nSaya ingin bertransaksi menggunakan perlindungan *Rekening Bersama Syariah ({rekber_website_domain})* agar dana aman hingga tanaman tiba dalam kondisi segar.\n\nMohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.\n\nTerima kasih.",
  rekber_template_fauna: "Halo *{store_title}*, saya berminat membeli / mengadopsi hewan berikut:\n\n*Hewan:* {item_name}\n*Harga:* {item_price}\n\nSaya ingin bertransaksi menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})* dengan proteksi garansi hidup & kesehatan saat tiba.\n\nMohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.\n\nTerima kasih.",
};

export const TICKET_STATUS_OPTIONS: TabletSelectOption[] = [
  { value: 'open', label: 'Open', badge: 'Baru', badgeBg: 'rgba(59, 130, 246, 0.15)', badgeColor: '#3b82f6', description: 'Tiket baru menunggu respon' },
  { value: 'in_progress', label: 'In Progress', badge: 'Proses', badgeBg: 'rgba(245, 158, 11, 0.15)', badgeColor: '#f59e0b', description: 'Sedang ditangani staf pengelola' },
  { value: 'waiting_user', label: 'Waiting User', badge: 'Menunggu', badgeBg: 'rgba(139, 92, 246, 0.15)', badgeColor: '#8b5cf6', description: 'Menunggu tanggapan dari merchant' },
  { value: 'resolved', label: 'Resolved', badge: 'Selesai', badgeBg: 'rgba(16, 185, 129, 0.15)', badgeColor: '#10b981', description: 'Kendala berhasil diselesaikan' },
  { value: 'closed', label: 'Closed', badge: 'Tutup', badgeBg: 'rgba(100, 116, 139, 0.15)', badgeColor: '#64748b', description: 'Tiket telah ditutup permanen' },
];

export const TICKET_PRIORITY_OPTIONS: TabletSelectOption[] = [
  { value: 'urgent', label: 'Urgent', badge: 'Mendesak', badgeBg: 'rgba(239, 68, 68, 0.15)', badgeColor: '#ef4444', description: 'Kendala fatal / sistematis' },
  { value: 'high', label: 'High', badge: 'Tinggi', badgeBg: 'rgba(249, 115, 22, 0.15)', badgeColor: '#f97316', description: 'Prioritas penanganan tinggi' },
  { value: 'medium', label: 'Medium', badge: 'Sedang', badgeBg: 'rgba(245, 158, 11, 0.15)', badgeColor: '#f59e0b', description: 'Kendala operasional umum' },
  { value: 'low', label: 'Low', badge: 'Rendah', badgeBg: 'rgba(16, 185, 129, 0.15)', badgeColor: '#10b981', description: 'Pertanyaan atau konsultasi' },
];

export const TICKET_CATEGORY_OPTIONS: TabletSelectOption[] = [
  { value: 'all', label: 'Semua Kategori' },
  { value: 'billing', label: 'Keuangan & Langganan', description: 'Pertanyaan tagihan atau aktivasi Pro' },
  { value: 'technical', label: 'Kendala Teknis & Bug', description: 'Masalah akses atau error aplikasi' },
  { value: 'catalog_help', label: 'Bantuan Katalog & Produk', description: 'Panduan upload item atau varian' },
  { value: 'account', label: 'Akun & Keamanan', description: 'Reset password atau keamanan toko' },
  { value: 'general', label: 'Pertanyaan Umum', description: 'Konsultasi fitur dan informasi umum' },
];

export const TICKET_PRIORITY_FILTER_OPTIONS: TabletSelectOption[] = [
  { value: 'all', label: 'Semua Prioritas' },
  { value: 'urgent', label: 'Urgent', badge: 'Mendesak', badgeBg: 'rgba(239, 68, 68, 0.15)', badgeColor: '#ef4444' },
  { value: 'high', label: 'High', badge: 'Tinggi', badgeBg: 'rgba(249, 115, 22, 0.15)', badgeColor: '#f97316' },
  { value: 'medium', label: 'Medium', badge: 'Sedang', badgeBg: 'rgba(245, 158, 11, 0.15)', badgeColor: '#f59e0b' },
  { value: 'low', label: 'Low', badge: 'Rendah', badgeBg: 'rgba(16, 185, 129, 0.15)', badgeColor: '#10b981' },
];

export function describeSubscriptionOrderHelper(o: any, googleSettings: any, isDark = false) {
    const rawStatus = (o?.payment_status || o?.status || 'pending').toLowerCase();
    const isPending = rawStatus === 'pending' || rawStatus === 'pending_payment' || rawStatus === 'pending_verification';
    const isActive = rawStatus === 'paid' || rawStatus === 'active';
    const isRejected = rawStatus === 'rejected' || rawStatus === 'expired' || rawStatus === 'cancelled' || rawStatus === 'failed';

    const finalAmount = Number(o?.final_amount ?? o?.amount ?? o?.price ?? 0);
    const originalAmount = Number(o?.original_amount ?? finalAmount);
    const discountAmount = Number(o?.discount_amount ?? 0);
    const uniqueCode = Number(o?.unique_code ?? 0);
    const couponCode = (o?.coupon_code || '').trim();
    const methodRaw = (o?.payment_method || '').toLowerCase().trim();
    const gatewayProvider = (o?.gateway_provider || '').toLowerCase().trim();
    const gatewayRef = (o?.gateway_reference || '').trim();
    const gatewayLink = (o?.gateway_payment_link || '').trim();
    const gatewayRawResponse = formatGatewayResponse(o?.gateway_raw_response);
    const configType = paymentChannel(o);

    const subChannelLabel =
      configType === 'coupon_free'
        ? 'Aktivasi Instan via Kupon Gratis 100%'
        : configType === 'gateway_aulaa'
          ? methodRaw.includes('va')
            ? 'Virtual Account (Aulaa Gateway)'
            : methodRaw.includes('ewallet')
              ? 'E-Wallet / Dompet Digital (Aulaa Gateway)'
              : methodRaw === 'cc' || methodRaw.includes('card')
                ? 'Kartu Kredit / Debit (Aulaa Gateway)'
                : 'QRIS Dinamis Instan (Aulaa Gateway)'
          : configType === 'manual_qris'
            ? `QRIS Statis Merchant (${googleSettings.payment_qris_manual_merchant || 'Catavor Official Merchant'})`
            : `Transfer Rekening Bank (${googleSettings.payment_bank_name || 'Bank BCA'} - ${googleSettings.payment_bank_account || '8720192831'})`;

    const configBadge =
      configType === 'gateway_aulaa'
        ? {
          key: 'gateway_aulaa' as const,
          label: 'AULAA PAYMENT GATEWAY',
          shortLabel: 'Aulaa Gateway',
          modeDesc: 'Otomatis via Webhook & API Aulaa.co',
          color: isDark ? '#38bdf8' : '#0369a1',
          bg: 'rgba(56, 189, 248, 0.14)',
          border: 'rgba(56, 189, 248, 0.35)'
        }
        : configType === 'manual_qris'
          ? {
            key: 'manual_qris' as const,
            label: 'QRIS MERCHANT MANUAL',
            shortLabel: 'QRIS Manual',
            modeDesc: 'Verifikasi Bukti Scan QRIS Statis (Nominal Pas)',
            color: isDark ? '#c4b5fd' : '#6d28d9',
            bg: 'rgba(139, 92, 246, 0.14)',
            border: 'rgba(139, 92, 246, 0.35)'
          }
          : configType === 'coupon_free'
            ? {
              key: 'coupon_free' as const,
              label: 'KUPON GRATIS 100%',
              shortLabel: 'Kupon Gratis',
              modeDesc: 'Bebas Biaya Tagihan (Rp 0)',
              color: isDark ? '#34d399' : '#047857',
              bg: 'rgba(16, 185, 129, 0.14)',
              border: 'rgba(16, 185, 129, 0.35)'
            }
            : {
              key: 'manual_bank' as const,
              label: 'TRANSFER BANK MANUAL',
              shortLabel: 'Transfer Bank',
              modeDesc: 'Verifikasi Mutasi Rekening & Kode Unik',
              color: isDark ? '#fbbf24' : '#92400e',
              bg: 'rgba(245, 158, 11, 0.14)',
              border: 'rgba(245, 158, 11, 0.35)'
            };

    const isGatewayUninitialized = configType === 'gateway_aulaa' && isPending && !gatewayRef && !gatewayLink;
    const isGatewayAwaitingCustomer = configType === 'gateway_aulaa' && isPending && !isGatewayUninitialized;
    const statusMeta =
      isGatewayUninitialized
        ? {
          label: 'SESI GATEWAY GAGAL TERBENTUK',
          shortLabel: 'Sesi Gateway Gagal',
          color: isDark ? '#fca5a5' : '#b91c1c',
          bg: 'rgba(239, 68, 68, 0.14)',
          border: 'rgba(239, 68, 68, 0.38)'
        }
        : rawStatus === 'pending_verification'
          ? {
            label: 'MENUNGGU VERIFIKASI BUKTI',
            shortLabel: 'Verifikasi Bukti',
            color: isDark ? '#38bdf8' : '#0369a1',
            bg: 'rgba(56, 189, 248, 0.15)',
            border: 'rgba(56, 189, 248, 0.35)'
          }
          : isGatewayAwaitingCustomer
            ? {
              label: 'MENUNGGU PEMBAYARAN DI AULAA',
              shortLabel: 'Menunggu Aulaa',
              color: isDark ? '#fbbf24' : '#92400e',
              bg: 'rgba(245, 158, 11, 0.15)',
              border: 'rgba(245, 158, 11, 0.35)'
            }
            : isPending
              ? {
                label: 'MENUNGGU PEMBAYARAN',
                shortLabel: 'Pending Bayar',
                color: isDark ? '#fbbf24' : '#92400e',
                bg: 'rgba(245, 158, 11, 0.15)',
                border: 'rgba(245, 158, 11, 0.35)'
              }
          : isActive
            ? {
              label: 'LUNAS & PAKET AKTIF',
              shortLabel: 'Aktif / Lunas',
              color: isDark ? '#34d399' : '#047857',
              bg: 'rgba(16, 185, 129, 0.15)',
              border: 'rgba(16, 185, 129, 0.35)'
            }
            : rawStatus === 'expired'
              ? {
                label: 'KEDALUWARSA',
                shortLabel: 'Kedaluwarsa',
                color: isDark ? '#cbd5e1' : '#475569',
                bg: 'rgba(148, 163, 184, 0.15)',
                border: 'rgba(148, 163, 184, 0.35)'
              }
              : rawStatus === 'failed'
                ? {
                  label: 'PEMBAYARAN GAGAL',
                  shortLabel: 'Gagal Bayar',
                  color: isDark ? '#fca5a5' : '#b91c1c',
                  bg: 'rgba(239, 68, 68, 0.15)',
                  border: 'rgba(239, 68, 68, 0.35)'
                }
                : rawStatus === 'cancelled' || rawStatus === 'canceled'
                  ? {
                    label: 'DIBATALKAN',
                    shortLabel: 'Dibatalkan',
                    color: isDark ? '#cbd5e1' : '#475569',
                    bg: 'rgba(148, 163, 184, 0.15)',
                    border: 'rgba(148, 163, 184, 0.35)'
                  }
                  : {
                    label: 'DITOLAK / DIBATALKAN',
                    shortLabel: 'Ditolak',
                    color: isDark ? '#fca5a5' : '#b91c1c',
                    bg: 'rgba(239, 68, 68, 0.15)',
                    border: 'rgba(239, 68, 68, 0.35)'
                  };

    const planCode = (o?.plan_code || o?.plan_name || o?.plan || 'pro').toLowerCase();
    const planLabel =
      planCode === 'pro_yearly' || planCode.includes('year')
        ? 'PRO TAHUNAN (365 HARI)'
        : planCode === 'free'
          ? 'PAKET STARTER (FREE)'
          : 'PRO BULANAN (30 HARI)';

    const storeName = o?.store?.store_title || o?.store_name || (o?.store_id ? `Toko #${o.store_id}` : 'Merchant Catavor');
    const storeSlug = o?.store?.slug || o?.store_slug || '';
    const storeCategory = o?.store?.category || o?.store?.catalog_type || '';
    const customerName = o?.user?.name || o?.sender_account_name || o?.store?.owner_name || 'Pemilik Toko';
    const customerEmail = o?.user?.email || '';
    const rawCustomerPhone = o?.sender_phone || o?.user?.whatsapp || o?.store?.whatsapp_number || '';
    const resolvedCustomerWa = resolveStoreDisplayWhatsApp(rawCustomerPhone);
    const customerPhone = resolvedCustomerWa?.displayText || '';
    const customerPhoneDigits = resolvedCustomerWa?.cleanDigits || '';
    const senderAccountName = (o?.sender_account_name || '').trim();
    const senderPhone = (o?.sender_phone || '').trim();
    const notes = (o?.notes || '').trim();
    const rejectionReasonText = (o?.rejection_reason || '').trim();
    const orderNumber = o?.order_number || o?.invoice_number || `INV-SUB-${o?.id}`;
    const rawProof = (o?.payment_proof_url || o?.transfer_proof_url || '').trim();
    let proofUrl = '';
    if (rawProof) {
      const orderId = o?.id || o?.order_number;
      if (orderId) {
        proofUrl = `/api/admin/subscription/orders/${encodeURIComponent(String(orderId))}/proof`;
      } else if (rawProof.startsWith('blob:') || rawProof.startsWith('data:image/')) {
        proofUrl = rawProof;
      }
    }
    const approvedByName = o?.approved_by_user?.name || (o?.approved_by ? `Admin #${o.approved_by}` : '');

    return {
      rawStatus,
      isPending,
      isActive,
      isRejected,
      finalAmount,
      originalAmount,
      discountAmount,
      uniqueCode,
      couponCode,
      configType,
      subChannelLabel,
      configBadge,
      statusMeta,
      planCode,
      planLabel,
      storeName,
      storeSlug,
      storeCategory,
      customerName,
      customerEmail,
      customerPhone,
      customerPhoneDigits,
      senderAccountName,
      senderPhone,
      notes,
      rejectionReason: rejectionReasonText,
      orderNumber,
      proofUrl,
      gatewayProvider: gatewayProvider || (configType === 'gateway_aulaa' ? 'aulaa' : 'manual'),
      gatewayRef,
      gatewayLink,
      gatewayRawResponse,
      isGatewayUninitialized,
      isGatewayAwaitingCustomer,
      approvedByName
    };
  }
