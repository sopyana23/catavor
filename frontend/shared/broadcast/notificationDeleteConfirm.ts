export type PendingNotificationDeleteAction =
  | { kind: 'single'; id: string | number; title?: string }
  | { kind: 'clear_read'; readCount: number };

export interface NotificationDeleteCopy {
  title: string;
  description: string;
  warningNote: string;
  confirmLabel: string;
  cancelLabel: string;
  previewTitle?: string;
}

/** Builds clear, consistent Indonesian confirmation copy for single or bulk notification removal. */
export function buildNotificationDeleteCopy(action: PendingNotificationDeleteAction): NotificationDeleteCopy {
  if (action.kind === 'clear_read') {
    const count = Math.max(0, Math.floor(Number(action.readCount) || 0));
    const countLabel = count > 0 ? `${count} notifikasi yang sudah dibaca` : 'seluruh riwayat notifikasi yang sudah dibaca';
    return {
      title: 'Bersihkan Notifikasi Terbaca?',
      description: `Sebanyak ${countLabel} akan dihapus dari pusat notifikasi toko Anda.`,
      warningNote: 'Notifikasi yang belum dibaca tidak akan terhapus. Tindakan ini tidak dapat dibatalkan.',
      confirmLabel: 'Ya, Bersihkan',
      cancelLabel: 'Batal',
    };
  }

  const cleanTitle = String(action.title || '').trim();
  const truncatedTitle = cleanTitle.length > 90 ? `${cleanTitle.slice(0, 87)}...` : cleanTitle;
  return {
    title: 'Hapus Notifikasi Ini?',
    description: truncatedTitle
      ? 'Notifikasi berikut akan dihapus dari daftar aktivitas Anda dan tidak dapat dipulihkan kembali.'
      : 'Notifikasi ini akan dihapus dari daftar aktivitas Anda dan tidak dapat dipulihkan kembali.',
    warningNote: 'Pastikan Anda tidak lagi membutuhkan informasi atau tautan tindak lanjut di dalamnya.',
    confirmLabel: 'Ya, Hapus',
    cancelLabel: 'Batal',
    previewTitle: truncatedTitle || undefined,
  };
}
