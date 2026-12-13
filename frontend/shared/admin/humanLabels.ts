/**
 * Shared human-readable Indonesian labels and canonical moderation taxonomy
 * across Desktop, Tablet, and Mobile frontends (QA #10, #11, #12, #18).
 */

export function formatAuditActionLabel(action?: string | null): string {
  const raw = String(action || '').trim().toLowerCase();
  if (!raw) return 'Aktivitas Sistem';
  const map: Record<string, string> = {
    'report.moderation_enforce': 'Keputusan Moderasi Laporan',
    'report.submitted': 'Pengiriman Laporan Pelanggaran Publik',
    'appeal.approve': 'Persetujuan Banding & Pemulihan',
    'appeal.reject': 'Penolakan Banding Kepatuhan',
    'billing.subscription_approve': 'Persetujuan Pembayaran Langganan',
    'billing.subscription_reject': 'Penolakan Pembayaran Langganan',
    'billing.subscription_reset_pending': 'Pengembalian Invoice ke Antrean',
    'billing.subscription_order_created': 'Pembuatan Pesanan Langganan',
    'billing.subscription_webhook_paid': 'Konfirmasi Pembayaran Gateway',
    'billing.subscription_webhook_expired': 'Tagihan Langganan Kedaluwarsa',
    'billing.subscription_webhook_failed': 'Pembayaran Langganan Gagal',
    'billing.subscription_webhook_refunded': 'Pengembalian Dana Langganan',
    'billing.ad_webhook_paid': 'Konfirmasi Pembayaran Iklan',
    'billing.ad_webhook_refunded': 'Pengembalian Dana Iklan',
    'subscription_plan.update': 'Perubahan Konfigurasi Paket & Harga',
    'coupon.create': 'Pembuatan Kupon Diskon',
    'coupon.update': 'Pembaruan Kupon Diskon',
    'coupon.delete': 'Penghapusan Kupon Diskon',
    'coupon.toggle': 'Ubah Status Aktif Kupon',
    'support.ticket_created': 'Pembuatan Tiket Bantuan Baru',
    'support.ticket_reply': 'Balasan Tiket Bantuan',
    'support.ticket_reply_admin': 'Balasan Tiket oleh Tim CS',
    'support.ticket_update': 'Perubahan Status Tiket Bantuan',
    'support.ticket_assign': 'Penugasan Agen Tiket',
    'support.ticket_close': 'Penutupan Tiket Bantuan',
    'store.create': 'Pembuatan Katalog Baru',
    'store.update': 'Pembaruan Profil Katalog',
    'store.profile_update': 'Pembaruan Profil & Pengaturan Katalog',
    'store.slug_changed': 'Perubahan Alamat Slug Katalog',
    'store.delete': 'Penghapusan Katalog',
    'store.suspend': 'Penangguhan Katalog',
    'store.ban': 'Pemblokiran Permanen Katalog',
    'store.reactivate': 'Pemulihan Katalog',
    'catalog.export_products_csv': 'Ekspor Katalog ke CSV',
    'master_option.create': 'Penambahan Data Master Katalog',
    'master_option.update': 'Pembaruan Data Master Katalog',
    'master_option.delete': 'Penghapusan Data Master Katalog',
    'product.create': 'Penambahan Item Katalog',
    'product.update': 'Pembaruan Item Katalog',
    'product.delete': 'Penghapusan Item Katalog',
    'product.price_change': 'Perubahan Harga Item',
    'product.auto_purge_regular_hard_deleted': 'Pembersihan Otomatis Item Terhapus',
    'auth.login': 'Login Akun',
    'auth.logout': 'Logout Akun',
    'auth.password_changed': 'Perubahan Kata Sandi',
    'auth.email_changed': 'Perubahan Alamat Email',
    'auth.password_reset_via_otp': 'Reset Kata Sandi via OTP',
    'auth.reauth_google': 'Verifikasi Ulang Google SSO',
    'account.delete': 'Penghapusan Akun Pengguna',
    'auth_login_failed': 'Percobaan Login Gagal',
    'auth_login_portal_mismatch': 'Login Salah Portal Akses',
    'auth_mfa_challenge': 'Tantangan Verifikasi MFA',
    'auth_mfa_setup_required': 'Wajib Aktivasi MFA',
    'auth_mfa_success': 'Verifikasi MFA Berhasil',
    'auth_mfa_enabled': 'Aktivasi MFA Keamanan',
    'auth_mfa_disabled': 'Penonaktifan MFA Keamanan',
    'auth_mfa_locked': 'Penguncian MFA Akibat Gagal Berulang',
    'cli_superadmin_created': 'Pembuatan Super Admin via CLI',
    'platform_staff_mfa_policy_disabled': 'Penonaktifan Kebijakan Wajib MFA Staf',
    'custom_domain_updated': 'Pembaruan Custom Domain',
    'custom_domain_verified': 'Verifikasi Custom Domain Berhasil',
    'custom_domain_removed': 'Penghapusan Custom Domain',
    'rbac_custom_role_created': 'Pembuatan Role Kustom RBAC',
    'rbac_custom_role_updated': 'Pembaruan Role Kustom RBAC',
    'rbac_custom_role_deleted': 'Penghapusan Role Kustom RBAC',
    'rbac.role_update': 'Pembaruan Izin Role Staf',
    'rbac.staff_assign': 'Penugasan Role Staf',
    'rbac.staff_revoke': 'Pencabutan Akses Staf',
    'admin.settings_updated': 'Pembaruan Pengaturan Platform',
    'admin.monetization_settings_updated': 'Pembaruan Pengaturan Monetisasi',
    'admin.faq_created': 'Penambahan FAQ Platform',
    'admin.faq_updated': 'Pembaruan FAQ Platform',
    'admin.faq_deleted': 'Penghapusan FAQ Platform',
    'admin.broadcast_notification': 'Pengiriman Siaran Notifikasi',
    'admin.publish_notification': 'Publikasi Notifikasi Platform',
    'admin.revoke_notification': 'Pencabutan Notifikasi Platform',
    'telegram.bot_create': 'Penambahan Bot Telegram',
    'telegram.bot_update': 'Pembaruan Bot Telegram',
    'telegram.bot_delete': 'Penghapusan Bot Telegram',
    'telegram.import_env': 'Impor Konfigurasi Telegram dari Env',
    'telegram.group_create': 'Penambahan Grup Telegram',
    'telegram.group_update': 'Pembaruan Grup Telegram',
    'telegram.group_delete': 'Penghapusan Grup Telegram',
    'telegram.topic_create': 'Penambahan Topik Grup Telegram',
    'telegram.topic_update': 'Pembaruan Topik Grup Telegram',
    'telegram.topic_delete': 'Penghapusan Topik Grup Telegram',
    'policy.update': 'Pembaruan Dokumen Kebijakan',
  };
  if (map[raw]) return map[raw];
  const wordMap: Record<string, string> = {
    create: 'Buat',
    created: 'Dibuat',
    update: 'Perbarui',
    updated: 'Diperbarui',
    delete: 'Hapus',
    deleted: 'Dihapus',
    removed: 'Dihapus',
    verified: 'Terverifikasi',
    failed: 'Gagal',
    enabled: 'Diaktifkan',
    disabled: 'Dinonaktifkan',
    success: 'Berhasil',
    settings: 'Pengaturan',
    setting: 'Pengaturan',
    role: 'Role',
    user: 'Pengguna',
    store: 'Katalog',
    product: 'Item',
    ticket: 'Tiket',
    report: 'Laporan',
    coupon: 'Kupon',
    policy: 'Kebijakan',
    admin: 'Admin',
  };
  return raw
    .replace(/[._-]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => wordMap[w] || w.replace(/^\w/, (ch) => ch.toUpperCase()))
    .join(' ');
}

export function formatAuditRoleLabel(role?: string | null): string {
  const raw = String(role || '').trim().toLowerCase();
  if (!raw) return 'Sistem';
  const map: Record<string, string> = {
    superadmin: 'Super Admin',
    admin: 'Admin Platform',
    merchant: 'Pemilik Katalog',
    owner: 'Pemilik Katalog',
    support: 'Staf Dukungan',
    finance: 'Staf Keuangan',
    compliance: 'Tim Kepatuhan',
    moderator: 'Moderator Kepatuhan',
    content: 'Staf Konten',
    analyst: 'Analis Platform',
    system: 'Sistem Otomatis',
  };
  if (map[raw]) return map[raw];
  return raw.replace(/[_-]+/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function formatAuditEntityTypeLabel(entityType?: string | null): string {
  const raw = String(entityType || '').trim().toLowerCase();
  if (!raw) return 'Umum';
  const map: Record<string, string> = {
    report: 'Laporan Pelanggaran',
    appeal: 'Banding Kepatuhan',
    store: 'Profil Katalog',
    product: 'Item Katalog',
    fauna: 'Item Katalog',
    category: 'Kategori',
    plan: 'Invoice Langganan',
    subscription_plan: 'Paket Langganan',
    subscription_order: 'Invoice Langganan',
    ad_order: 'Invoice Iklan',
    ad_campaign: 'Kampanye Iklan',
    coupon: 'Kupon Diskon',
    ticket: 'Tiket Bantuan',
    support_ticket: 'Tiket Bantuan',
    user: 'Akun Pengguna',
    staff: 'Akun Staf',
    role: 'Role RBAC',
    platform_role: 'Role Platform',
    platform_faq: 'FAQ Platform',
    master_option: 'Opsi Master Katalog',
    notification: 'Notifikasi',
    policy: 'Kebijakan Platform',
    setting: 'Pengaturan Platform',
    settings: 'Pengaturan Platform',
    telegram: 'Integrasi Telegram',
    telegram_bot: 'Bot Telegram',
    telegram_topic: 'Topik Telegram',
    telegram_group: 'Grup Telegram',
    two_factor_recovery: 'Pemulihan MFA',
  };
  if (map[raw]) return map[raw];
  return raw.replace(/[_-]+/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function formatAuditCategoryLabel(category?: string | null): string {
  const raw = String(category || '').trim().toLowerCase();
  const map: Record<string, string> = {
    security: 'Keamanan',
    catalog: 'Katalog',
    store: 'Toko',
    billing: 'Finansial',
    moderation: 'Moderasi',
    superadmin: 'Superadmin',
    market_intel: 'Riset Pasar',
    settings: 'Pengaturan',
    system: 'Sistem',
  };
  return map[raw] || 'Aktivitas';
}

export function formatTicketStatusLabel(status?: string | null): string {
  const raw = String(status || '').trim().toLowerCase();
  switch (raw) {
    case 'open':
      return 'Baru Masuk';
    case 'waiting_agent':
      return 'Menunggu Agen';
    case 'in_progress':
      return 'Sedang Ditangani';
    case 'waiting_user':
      return 'Menunggu Merchant';
    case 'resolved':
      return 'Selesai';
    case 'closed':
      return 'Ditutup';
    default:
      return raw ? raw.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'Terbuka';
  }
}

export function formatTicketPriorityLabel(priority?: string | null): string {
  const raw = String(priority || '').trim().toLowerCase();
  switch (raw) {
    case 'low':
      return 'Rendah';
    case 'medium':
      return 'Sedang';
    case 'high':
      return 'Tinggi';
    case 'urgent':
      return 'Mendesak';
    default:
      return 'Sedang';
  }
}

export function formatTicketCategoryLabel(category?: string | null): string {
  const raw = String(category || '').trim().toLowerCase();
  switch (raw) {
    case 'billing':
      return 'Tagihan & Langganan';
    case 'technical':
      return 'Kendala Teknis';
    case 'catalog_help':
      return 'Bantuan Katalog';
    case 'account':
      return 'Akun & Akses';
    case 'compliance':
    case 'appeal':
      return 'Banding & Kepatuhan';
    case 'report':
      return 'Laporan Pelanggaran';
    case 'general':
    default:
      return 'Pertanyaan Umum';
  }
}

export function getModerationActionLabel(action?: string | null): string {
  const raw = String(action || '').trim().toLowerCase();
  switch (raw) {
    case 'none':
    case '':
      return 'Tanpa Sanksi';
    case 'warning_issued':
      return 'Peringatan Resmi (Strike)';
    case 'item_needs_fix':
      return 'Minta Perbaikan Item';
    case 'item_locked':
    case 'item_hidden':
      return 'Sembunyikan & Kunci Item';
    case 'item_banned':
      return 'Blokir Permanen Item';
    case 'item_restored':
      return 'Pulihkan Item';
    case 'catalog_suspended':
      return 'Tangguhkan Sementara Katalog (Suspend)';
    case 'catalog_banned':
      return 'Blokir Permanen Katalog (Banned)';
    case 'account_banned':
      return 'Blokir Permanen Akun & Seluruh Katalog';
    case 'catalog_reactivated':
      return 'Pulihkan Katalog';
    default:
      return raw;
  }
}

export function getDefaultActionForDecision(decisionStatus: string, targetType: string): string {
  const st = String(decisionStatus || '').toLowerCase();
  const isItem = String(targetType || '').toLowerCase() === 'item';
  switch (st) {
    case 'action_taken':
      // Default to lightest sanction (QA #10): Warning for catalog, Needs Fix for item
      return isItem ? 'item_needs_fix' : 'warning_issued';
    case 'banned':
      return isItem ? 'item_banned' : 'catalog_banned';
    case 'resolved':
      return isItem ? 'item_restored' : 'catalog_reactivated';
    case 'investigating':
    case 'dismissed':
    case 'rejected':
    case 'pending':
    default:
      return 'none';
  }
}

export function isHighImpactModerationAction(action?: string | null): boolean {
  const raw = String(action || '').trim().toLowerCase();
  return (
    raw === 'catalog_suspended' ||
    raw === 'catalog_banned' ||
    raw === 'account_banned' ||
    raw === 'item_locked' ||
    raw === 'item_hidden' ||
    raw === 'item_banned' ||
    raw === 'item_needs_fix'
  );
}

export function requiresMandatoryOfficialReason(action?: string | null): boolean {
  const raw = String(action || '').trim().toLowerCase();
  return (
    raw === 'catalog_suspended' ||
    raw === 'catalog_banned' ||
    raw === 'account_banned' ||
    raw === 'item_locked' ||
    raw === 'item_hidden' ||
    raw === 'item_banned'
  );
}

export function getModerationDecisionContextCopy(decisionStatus: string): {
  sectionTitle: string;
  infoText: string;
  needsActionPicker: boolean;
} {
  const st = String(decisionStatus || '').toLowerCase();
  switch (st) {
    case 'investigating':
      return {
        sectionTitle: 'Status Investigasi Aktif',
        infoText:
          'Tidak ada sanksi yang dijatuhkan pada tahap ini. Pemilik katalog akan menerima email pemberitahuan bahwa laporan sedang dalam peninjauan.',
        needsActionPicker: false,
      };
    case 'dismissed':
    case 'rejected':
      return {
        sectionTitle: 'Penutupan Laporan Tanpa Sanksi',
        infoText:
          'Laporan akan ditutup tanpa penerapan sanksi administratif. Pelapor akan menerima email hasil peninjauan.',
        needsActionPicker: false,
      };
    case 'resolved':
      return {
        sectionTitle: 'Pemulihan & Penyelesaian Kasus',
        infoText:
          'Pilih tindakan pemulihan bila katalog atau item sebelumnya ditangguhkan/disembunyikan, atau biarkan tanpa sanksi bila sudah aktif.',
        needsActionPicker: true,
      };
    case 'banned':
      return {
        sectionTitle: 'Penegakan Pemblokiran Permanen (Final)',
        infoText:
          'Tindakan pemblokiran permanen bersifat final dan tidak dapat dipulihkan. Pemilik katalog diblokir membuat katalog baru.',
        needsActionPicker: true,
      };
    case 'action_taken':
    default:
      return {
        sectionTitle: 'Tindakan Penegakan Kepatuhan',
        infoText:
          'Default tindakan adalah Peringatan Resmi (ringan). Sanksi berat seperti Suspend atau Sembunyikan Item akan meminta dialog konfirmasi berdampak.',
        needsActionPicker: true,
      };
  }
}

export function formatRupiahDigitsInput(raw: string): number {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  if (!digits) return 0;
  return Number.parseInt(digits, 10) || 0;
}

export function formatThousandsID(val: number | string | null | undefined): string {
  const num = typeof val === 'number' ? val : formatRupiahDigitsInput(String(val ?? ''));
  if (!num || num <= 0) return '';
  return num.toLocaleString('id-ID');
}
