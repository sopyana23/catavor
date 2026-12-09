import { isDarkThemeName } from '../theme/merchantAdminThemeCore.ts';

export interface ItemModerationMeta {
  status: string;
  label: string;
  shortLabel: string;
  title: string;
  bannerTitle: string;
  bannerDescription: string;
  color: string;
  bg: string;
  border: string;
  isLocked: boolean;
  isModerated: boolean;
}

export function getItemModerationMeta(
  status?: string | null,
  options?: { isDark?: boolean }
): ItemModerationMeta | null {
  const normalized = String(status || '').trim().toLowerCase();
  const isDark =
    options?.isDark ??
    (typeof document !== 'undefined' &&
      isDarkThemeName(document.documentElement.getAttribute('data-theme')));
  switch (normalized) {
    case 'needs_fix':
      return {
        status: 'needs_fix',
        label: 'Perlu Perbaikan',
        shortLabel: 'Perlu Edit',
        title: 'Item perlu perbaikan data sesuai catatan tim kepatuhan sebelum ditinjau ulang',
        bannerTitle: 'Item Memerlukan Perbaikan Data',
        bannerDescription: 'Tim kepatuhan menyembunyikan item ini sementara agar Anda dapat mengedit informasi produk dan mengajukan peninjauan ulang.',
        color: isDark ? '#fcd34d' : '#92400e',
        bg: isDark ? 'rgba(245, 158, 11, 0.16)' : 'rgba(245, 158, 11, 0.14)',
        border: 'rgba(245, 158, 11, 0.35)',
        isLocked: false,
        isModerated: true
      };
    case 'in_review':
      return {
        status: 'in_review',
        label: 'Ditinjau Ulang',
        shortLabel: 'Ditinjau',
        title: 'Perbaikan item sedang dalam antrean peninjauan ulang tim kepatuhan',
        bannerTitle: 'Sedang Ditinjau Ulang Tim Kepatuhan',
        bannerDescription: 'Pengajuan perbaikan Anda sudah diterima. Pengeditan dan aktivasi dikunci sementara hingga evaluasi kepatuhan selesai.',
        color: isDark ? '#93c5fd' : '#1d4ed8',
        bg: isDark ? 'rgba(59, 130, 246, 0.16)' : 'rgba(37, 99, 235, 0.11)',
        border: 'rgba(37, 99, 235, 0.32)',
        isLocked: true,
        isModerated: true
      };
    case 'locked':
    case 'hidden':
      return {
        status: normalized,
        label: 'Terkunci (Moderasi)',
        shortLabel: 'Terkunci',
        title: 'Dinonaktifkan dan dikunci sementara oleh tim moderasi platform',
        bannerTitle: 'Item Dikunci oleh Tim Moderasi',
        bannerDescription: 'Item ini dinonaktifkan dan dikunci dari pengeditan mandiri karena dugaan pelanggaran kebijakan. Ajukan banding kepatuhan melalui Pusat Bantuan jika diperlukan.',
        color: isDark ? '#fca5a5' : '#b91c1c',
        bg: isDark ? 'rgba(239, 68, 68, 0.16)' : 'rgba(239, 68, 68, 0.11)',
        border: 'rgba(239, 68, 68, 0.32)',
        isLocked: true,
        isModerated: true
      };
    case 'banned':
      return {
        status: 'banned',
        label: 'Diblokir Permanen',
        shortLabel: 'Diblokir',
        title: 'Diblokir permanen oleh tim moderasi platform',
        bannerTitle: 'Item Diblokir Permanen',
        bannerDescription: 'Item ini telah diblokir secara permanen karena pelanggaran berat standar komunitas.',
        color: isDark ? '#fca5a5' : '#991b1b',
        bg: isDark ? 'rgba(185, 28, 28, 0.2)' : 'rgba(185, 28, 28, 0.12)',
        border: 'rgba(185, 28, 28, 0.35)',
        isLocked: true,
        isModerated: true
      };
    default:
      return null;
  }
}

export function formatReportStatusLabel(status?: string | null): string {
  const normalized = String(status || '').trim().toLowerCase();
  switch (normalized) {
    case 'pending':
    case '':
      return 'Menunggu';
    case 'investigating':
    case 'in_review':
      return 'Investigasi';
    case 're_review':
      return 'Revisi Masuk';
    case 'action_taken':
      return 'Ditindak';
    case 'banned':
      return 'Banned';
    case 'dismissed':
      return 'Ditolak';
    case 'resolved':
      return 'Selesai';
    default:
      return String(status).trim();
  }
}

export function formatReportActionLabel(action?: string | null): string {
  const normalized = String(action || '').trim().toLowerCase();
  switch (normalized) {
    case 'warning_issued':
      return 'Peringatan Diterbitkan';
    case 'item_needs_fix':
      return 'Item Perlu Perbaikan';
    case 'item_locked':
      return 'Item Dikunci';
    case 'item_hidden':
      return 'Item Disembunyikan';
    case 'item_banned':
      return 'Item Diblokir Permanen';
    case 'item_restored':
      return 'Item Dipulihkan';
    case 'catalog_suspended':
      return 'Katalog Ditangguhkan';
    case 'catalog_banned':
      return 'Katalog Diblokir Permanen';
    case 'account_banned':
      return 'Akun Diblokir Permanen';
    case 'catalog_reactivated':
      return 'Katalog Diaktifkan Kembali';
    case 'none':
    case '':
      return 'Tidak Ada Sanksi';
    default:
      return String(action).trim();
  }
}
