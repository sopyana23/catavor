export type ToastTone = 'success' | 'error' | 'info';
export type ToastDeviceFormFactor = 'desktop' | 'tablet' | 'mobile';

export interface ToastPalette {
  accent: string;
  labelColor: string;
  bgTint: string;
  border: string;
  iconBg: string;
  iconBorder: string;
  shadow: string;
  closeBg: string;
  closeHoverBg: string;
}

const LIGHT_THEME_NAMES = new Set([
  'admin-light',
  'navy',
  'pastel',
  'cream',
  'sage',
  'atelier',
  'light',
  'minimalist',
]);

const DANGLING_SUFFIX_WORDS = new Set([
  'ke',
  'di',
  'dari',
  'pada',
  'untuk',
  'yang',
  'dan',
  'atau',
  'agar',
  'saat',
  'oleh',
  'dengan',
  'telah',
  'sudah',
  'sedang',
  'karena',
  'sehingga',
  'jika',
  'bila',
  'sebagai',
  'menjadi',
  'secara',
]);

export function detectIsLightTheme(themeName?: string | null): boolean {
  let resolved = (themeName || '').trim().toLowerCase();
  if (!resolved && typeof document !== 'undefined') {
    resolved = (
      document.documentElement?.getAttribute('data-theme') ||
      document.body?.getAttribute('data-theme') ||
      ''
    )
      .trim()
      .toLowerCase();
  }
  return LIGHT_THEME_NAMES.has(resolved);
}

export function getDefaultToastMaxChars(formFactor: ToastDeviceFormFactor): number {
  switch (formFactor) {
    case 'mobile':
      return 48;
    case 'tablet':
      return 60;
    case 'desktop':
    default:
      return 72;
  }
}

export function getToastStatusLabel(type: ToastTone, message: string): string {
  const normalized = (message || '').trim().toLowerCase();
  if (type === 'error') {
    return normalized.startsWith('gagal') || normalized.startsWith('tidak ')
      ? 'Kendala'
      : 'Gagal';
  }
  if (type === 'info') {
    return 'Informasi';
  }
  return normalized.startsWith('berhasil') ? 'Sukses' : 'Berhasil';
}

export function getToastPalette(type: ToastTone, isLightTheme: boolean): ToastPalette {
  if (isLightTheme) {
    if (type === 'error') {
      return {
        accent: '#dc2626',
        labelColor: '#b91c1c',
        bgTint: 'color-mix(in srgb, var(--bg-card, #ffffff) 95%, #dc2626 5%)',
        border: 'color-mix(in srgb, var(--border-light, #cbd5e1) 58%, #dc2626 42%)',
        iconBg: 'rgba(220, 38, 38, 0.11)',
        iconBorder: 'rgba(220, 38, 38, 0.28)',
        shadow: '0 14px 32px -8px rgba(15, 23, 42, 0.16), 0 2px 8px rgba(220, 38, 38, 0.08)',
        closeBg: 'rgba(15, 23, 42, 0.05)',
        closeHoverBg: 'rgba(15, 23, 42, 0.1)',
      };
    }
    if (type === 'info') {
      return {
        accent: '#0284c7',
        labelColor: '#0369a1',
        bgTint: 'color-mix(in srgb, var(--bg-card, #ffffff) 95%, #0284c7 5%)',
        border: 'color-mix(in srgb, var(--border-light, #cbd5e1) 60%, #0284c7 40%)',
        iconBg: 'rgba(2, 132, 199, 0.11)',
        iconBorder: 'rgba(2, 132, 199, 0.28)',
        shadow: '0 14px 32px -8px rgba(15, 23, 42, 0.16), 0 2px 8px rgba(2, 132, 199, 0.08)',
        closeBg: 'rgba(15, 23, 42, 0.05)',
        closeHoverBg: 'rgba(15, 23, 42, 0.1)',
      };
    }
    return {
      accent: '#059669',
      labelColor: '#047857',
      bgTint: 'color-mix(in srgb, var(--bg-card, #ffffff) 95%, #059669 5%)',
      border: 'color-mix(in srgb, var(--border-light, #cbd5e1) 60%, #059669 40%)',
      iconBg: 'rgba(5, 150, 105, 0.11)',
      iconBorder: 'rgba(5, 150, 105, 0.28)',
      shadow: '0 14px 32px -8px rgba(15, 23, 42, 0.16), 0 2px 8px rgba(5, 150, 105, 0.08)',
      closeBg: 'rgba(15, 23, 42, 0.05)',
      closeHoverBg: 'rgba(15, 23, 42, 0.1)',
    };
  }

  if (type === 'error') {
    return {
      accent: '#ef4444',
      labelColor: '#f87171',
      bgTint: 'color-mix(in srgb, var(--bg-card, #0f172a) 92%, #ef4444 8%)',
      border: 'color-mix(in srgb, rgba(255, 255, 255, 0.14) 52%, #ef4444 48%)',
      iconBg: 'rgba(239, 68, 68, 0.16)',
      iconBorder: 'rgba(239, 68, 68, 0.36)',
      shadow: '0 18px 40px -8px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(239, 68, 68, 0.14)',
      closeBg: 'rgba(148, 163, 184, 0.14)',
      closeHoverBg: 'rgba(148, 163, 184, 0.24)',
    };
  }
  if (type === 'info') {
    return {
      accent: '#38bdf8',
      labelColor: '#38bdf8',
      bgTint: 'color-mix(in srgb, var(--bg-card, #0f172a) 92%, #38bdf8 8%)',
      border: 'color-mix(in srgb, rgba(255, 255, 255, 0.14) 55%, #38bdf8 45%)',
      iconBg: 'rgba(56, 189, 248, 0.15)',
      iconBorder: 'rgba(56, 189, 248, 0.34)',
      shadow: '0 18px 40px -8px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(56, 189, 248, 0.12)',
      closeBg: 'rgba(148, 163, 184, 0.14)',
      closeHoverBg: 'rgba(148, 163, 184, 0.24)',
    };
  }
  return {
    accent: '#10b981',
    labelColor: '#34d399',
    bgTint: 'color-mix(in srgb, var(--bg-card, #0f172a) 92%, #10b981 8%)',
    border: 'color-mix(in srgb, rgba(255, 255, 255, 0.14) 55%, #10b981 45%)',
    iconBg: 'rgba(16, 185, 129, 0.16)',
    iconBorder: 'rgba(16, 185, 129, 0.34)',
    shadow: '0 18px 40px -8px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(16, 185, 129, 0.12)',
    closeBg: 'rgba(148, 163, 184, 0.14)',
    closeHoverBg: 'rgba(148, 163, 184, 0.24)',
  };
}

function finalizeTruncatedText(text: string, maxChars: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) {
    return clean;
  }

  // Prefer keeping the first complete clause when multiple sentences bloat the toast
  const firstSentenceMatch = clean.match(/^(.{16,}?)[.!?]\s+\S/);
  if (firstSentenceMatch && firstSentenceMatch[1].length <= maxChars) {
    return firstSentenceMatch[1].trim();
  }

  const budget = Math.max(18, maxChars - 3);
  const rawSlice = clean.slice(0, budget);
  const lastSpace = rawSlice.lastIndexOf(' ');
  let cut = lastSpace >= Math.floor(budget * 0.52) ? rawSlice.slice(0, lastSpace) : rawSlice;
  cut = cut.replace(/[,:;-]+$/, '').trim();

  // Avoid orphan prepositions/conjunctions like "... disalin ke..."
  const words = cut.split(' ');
  while (words.length > 2 && DANGLING_SUFFIX_WORDS.has(words[words.length - 1].toLowerCase())) {
    words.pop();
  }
  const normalizedCut = words.join(' ').replace(/[,:;-]+$/, '').trim();
  return `${normalizedCut || cut}...`;
}

export function compactToastMessage(msg: string, maxChars: number = 60): string {
  if (!msg || typeof msg !== 'string') return '';
  let text = msg
    .replace(/\u26a0\ufe0f?|\ufe0f/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

  const exactReplacements: [RegExp, string][] = [
    [/^Item ini berstatus DIARSIPKAN\. Kuota aktif katalog Anda \((\d+\/\d+)\) sudah penuh\..*$/i, 'Kuota penuh ($1). Arsipkan item lain'],
    [/^Batas katalog aktif.*?(\d+\s*item).*telah tercapai\..*$/i, 'Kuota penuh ($1). Upgrade paket'],
    [/^Terima kasih\. Laporan #([A-Za-z0-9-]+).*ke tim kepatuhan\.*$/i, 'Laporan #$1 terkirim'],
    [/^Terima kasih! Ulasan kepuasan Anda berhasil disimpan\.*$/i, 'Ulasan kepuasan tersimpan'],
    [/^Selamat! Katalog Anda berhasil diaktifkan kembali\..*$/i, 'Katalog aktif kembali (45 hari)'],
    [/^Selamat! (?:Katalog|Toko) Anda telah berhasil di-upgrade ke (.*?)[!.]?$/i, 'Upgrade ke $1 berhasil'],
    [/^Selamat Datang! Akun dan katalog usaha Anda berhasil dibuat\.*$/i, 'Akun dan katalog berhasil dibuat'],
    [/^Selamat datang kembali di (.*?)!$/i, 'Selamat datang kembali, $1'],
    [/^Selamat datang di (.*?)!$/i, 'Selamat datang di $1'],
    [/^Masa aktif katalog berhasil diperpanjang 45 hari!?$/i, 'Masa aktif diperpanjang 45 hari'],
    [/^Tagihan\s+(\S+)\s+telah dibatalkan atau ditutup\..*$/i, 'Tagihan $1 dibatalkan'],
    [/^Tagihan\s+(\S+)\s+masih menunggu penyelesaian pembayaran\..*$/i, 'Tagihan $1 menunggu pembayaran'],
    [/^Tagihan\s+(\S*)\s*masih aktif\s*\(([^)]+)\)\..*$/i, 'Tagihan $1 $2'],
    [/^Memeriksa status pembayaran tagihan\s+(\S+)\..*$/i, 'Memeriksa tagihan $1'],
    [/^Tautan pembayaran Aulaa belum tersedia\..*$/i, 'Tautan pembayaran belum siap'],
    [/^Paket Anda masih aktif \(([^)]+)\)\..*$/i, 'Paket masih aktif ($1)'],
    [/^Jadwal downgrade berhasil dibatalkan\..*$/i, 'Jadwal downgrade dibatalkan'],
    [/^Aksi dinonaktifkan sementara karena status operasional toko sedang dibekukan\.*$/i, 'Aksi nonaktif: toko dibekukan'],
    [/^(?:Operasional katalog|Toko Anda) sedang dibekukan sementara.*?(?:Pengeditan|Perubahan item) dinonaktifkan\.*$/i, 'Edit item nonaktif: toko dibekukan'],
    [/^(?:Operasional katalog|Toko Anda) sedang dibekukan sementara.*?Penambahan (?:produk baru|item) dinonaktifkan\.*$/i, 'Tambah item nonaktif: toko dibekukan'],
    [/^(?:Operasional katalog|Toko Anda) sedang dibekukan sementara.*?Penghapusan (?:produk|item) dinonaktifkan\.*$/i, 'Hapus item nonaktif: toko dibekukan'],
    [/^(?:Operasional katalog|Toko Anda) sedang dibekukan sementara.*$/i, 'Perubahan nonaktif: toko dibekukan'],
    [/^Akun toko Anda telah dipulihkan oleh Tim Kepatuhan platform\.*$/i, 'Akun toko berhasil dipulihkan'],
    [/^Sanksi pemblokiran\/penghapusan permanen bersifat final.*$/i, 'Sanksi permanen tidak bisa dibanding'],
    [/^Permohonan banding Anda sedang aktif diproses \((Tiket #[^)]+)\)\.*$/i, 'Banding sedang diproses ($1)'],
    [/^Mode Pratinjau: Menguji tautan WhatsApp katalog Anda\.\.\.*$/i, 'Menguji tautan WhatsApp...'],
    [/^Mode Pratinjau: Menguji tautan toko online Anda\.\.\.*$/i, 'Menguji tautan toko...'],
    [/^Nomor WhatsApp admin\/agen belum dikonfigurasi.*$/i, 'Nomor WhatsApp belum diatur'],
    [/^Otentikasi Google Berhasil! Silakan lengkapi Informasi Katalog.*$/i, 'Google terhubung, lengkapi data'],
    [/^Popup diblokir oleh browser Anda\..*$/i, 'Izinkan popup untuk login Google'],
    [/^Gagal mendapatkan informasi email dari Google\..*$/i, 'Gagal akses email akun Google'],
    [/^Silakan centang persetujuan Syarat & Ketentuan serta Kebijakan Privasi.*$/i, 'Setujui Syarat & Ketentuan'],
    [/^Formulir (?:banding kepatuhan|klarifikasi produk) telah disiapkan.*$/i, 'Formulir klarifikasi disiapkan'],
    [/^Maksimum 5 file (?:lampiran berkas\/screenshot|lampiran|screenshot\/gambar) per pengiriman\.*$/i, 'Maksimal 5 lampiran berkas'],
    [/^Maksimal (\d+) foto\. Hanya \1 foto pertama.*$/i, 'Maksimal $1 foto per item'],
    [/^(\d+) foto (?:berhasil dipilih|dipilih|siap)!?\s*(?:\([^)]+\))?.*$/i, '$1 foto siap. Klik Simpan Item'],
    [/^Pratinjau foto siap!.*$/i, 'Foto siap. Klik Simpan Item'],
    [/^Pratinjau logo siap!.*$/i, 'Logo siap. Klik Simpan Pengaturan'],
    [/^Pratinjau sampul siap!.*$/i, 'Sampul siap. Klik Simpan'],
    [/^Terjadi kesalahan saat mengunggah (?:berkas lampiran|gambar screenshot)\.*$/i, 'Gagal unggah berkas'],
    [/^Tautan produk berhasil disalin.*$/i, 'Tautan produk disalin'],
    [/^(?:Link|Tautan) katalog berhasil disalin.*$/i, 'Tautan katalog disalin'],
    [/^Tautan (?:toko|katalog) berhasil diperbarui ke (\S+?)!?$/i, 'Tautan diperbarui: $1'],
    [/^Slug katalog belum tersedia, (?:link|tautan) tidak dapat disalin\.?$/i, 'Tautan katalog belum tersedia'],
    [/^Slug katalog belum tersedia, QR tidak dapat dibuat\.?$/i, 'QR gagal dibuat: slug belum siap'],
    [/^Nomor (?:kasus|berkas) #([A-Za-z0-9-]+) disalin.*$/i, 'Nomor kasus #$1 disalin'],
    [/^Baris ads\.txt disalin.*$/i, 'ads.txt disalin'],
    [/^Pengaturan (?:profil & etalase katalog|katalog) berhasil disimpan!?$/i, 'Pengaturan katalog disimpan'],
    [/^Pengaturan Google AdSense & Analytics berhasil disimpan!?$/i, 'Pengaturan Google disimpan'],
    [/^Pengaturan custom domain berhasil disimpan!?$/i, 'Custom domain disimpan'],
    [/^Tindakan moderasi berhasil diterapkan.*$/i, 'Moderasi diterapkan'],
    [/^Tanggapan Anda telah terkirim ke Tim Kepatuhan!?$/i, 'Tanggapan dikirim ke Kepatuhan'],
    [/^Siaran berhasil dihapus dari riwayat publikasi$/i, 'Siaran dihapus'],
    [/^Siaran pengumuman berhasil disebarkan!?$/i, 'Siaran terkirim'],
    [/^Template preset industri berhasil diterapkan.*$/i, 'Preset industri diterapkan'],
    [/^Nama kategori(?:\/opsi)? berhasil diubah dan disinkronkan!?$/i, 'Nama kategori diperbarui'],
    [/^Kategori berhasil dihapus dan item telah dialihkan!?$/i, 'Kategori dihapus & item dialihkan'],
    [/^Kategori "([^"]+)" adalah standar bawaan sistem dan tidak dapat dihapus\.?$/i, 'Kategori bawaan tidak bisa dihapus'],
    [/^Kategori "([^"]+)" adalah standar bawaan sistem dan tidak dapat diubah namanya\.?$/i, 'Kategori bawaan tidak bisa diubah'],
    [/^Kategori "([^"]+)" sudah (?:tersedia sebagai |merupakan )?standar bawaan sistem\.?$/i, 'Kategori "$1" sudah tersedia'],
    [/^Tidak ada opsi (?:kategori )?pengganti lain yang tersedia.*$/i, 'Perlu opsi pengganti lainnya'],
    [/^Data item katalog \(([^)]+)\) berhasil diunduh!?$/i, 'Ekspor $1 selesai'],
    [/^Data item katalog berhasil diekspor \(([^)]+)\)!?$/i, 'Ekspor $1 selesai'],
    [/^Menyiapkan berkas ekspor data item ([^.]+)\.\.\.$/i, 'Menyiapkan ekspor $1...'],
    [/^Gagal mengunduh berkas ekspor ([^.]+)$/i, 'Gagal ekspor data $1'],
    [/^Format (?:katalog beralih|beralih) ke ([^.]+)\..*$/i, 'Format beralih ke $1'],
    [/^Logo berhasil dipilih!.*$/i, 'Logo dipilih, klik simpan'],
    [/^Logo\/Ikon harus berukuran persegi.*$/i, 'Logo harus persegi (1:1)'],
    [/^Akses ditolak atau sesi Anda telah habis.*$/i, 'Sesi habis, login ulang'],
    [/^Sesi Anda (?:berakhir|telah berakhir).*$/i, 'Sesi habis, login ulang'],
    [/^Koneksi internet terputus\. Gagal memperbarui profil\.*$/i, 'Gagal perbarui profil'],
    [/^Koneksi internet bermasalah\. Gagal menyimpan pengaturan\.*$/i, 'Gagal simpan pengaturan'],
    [/^Koneksi terputus\. Pastikan server backend Catavor aktif\.?$/i, 'Koneksi ke server terputus'],
    [/^Koneksi terputus ke server saat mengunggah logo\.*$/i, 'Gagal unggah logo'],
    [/^Koneksi terputus ke server\. Periksa jaringan Anda\.*$/i, 'Koneksi server terputus'],
    [/^Terjadi kesalahan koneksi saat beralih profil katalog\.?$/i, 'Gagal beralih katalog'],
    [/^Terjadi kesalahan saat otentikasi Google SSO\.*$/i, 'Gagal login Google'],
    [/^Terjadi kesalahan saat upgrade plan$/i, 'Gagal upgrade plan'],
    [/^Terjadi kesalahan saat mengunggah gambar\. Silakan login ulang\.*$/i, 'Gagal unggah gambar'],
    [/^Status langganan dan kuota berhasil diperbarui!?$/i, 'Status langganan diperbarui'],
    [/^Semua notifikasi (?:telah )?ditandai (?:telah )?(?:sebagai )?dibaca!?$/i, 'Semua notifikasi dibaca'],
    [/^Semua notifikasi telah ditandai terbaca!?$/i, 'Semua notifikasi dibaca'],
    [/^Riwayat notifikasi terbaca telah dibersihkan!?$/i, 'Riwayat notifikasi dibersihkan'],
    [/^Gagal membersihkan riwayat notifikasi terbaca$/i, 'Gagal bersihkan riwayat'],
    [/^Membuka formulir perbaikan item untuk diajukan tinjauan ulang\.*$/i, 'Membuka form perbaikan item'],
    [/^Beralih ke inventaris produk\. Silakan pilih item untuk diperbaiki\.*$/i, 'Pilih item untuk diperbaiki'],
    [/^Membuka inventaris\. Silakan pilih item yang perlu diperbaiki\.*$/i, 'Pilih item untuk diperbaiki'],
    [/^Beralih ke formulir pengajuan banding kepatuhan$/i, 'Membuka form banding kepatuhan'],
    [/^Form memiliki perubahan yang belum disimpan\..*$/i, 'Ada perubahan belum disimpan'],
    [/^Mohon periksa kembali kolom pengaturan yang masih kosong atau tidak valid\.*$/i, 'Periksa kolom yang belum valid'],
    [/^Mohon lengkapi judul kendala dan rincian pesan terlebih dahulu\.*$/i, 'Lengkapi judul dan rincian pesan'],
    [/^Harap unggah bukti transfer pembayaran terlebih dahulu$/i, 'Unggah bukti transfer dahulu'],
    [/^Harap cantumkan nama akun pengirim untuk verifikasi mutasi$/i, 'Isi nama akun pengirim'],
    [/^Ukuran file maksimal bukti transfer adalah 5 MB\.$/i, 'Ukuran bukti transfer maks 5 MB'],
    [/^Sistem pembayaran sedang dalam masa pemeliharaan\.$/i, 'Sistem bayar sedang pemeliharaan'],
    [/^Catatan internal CS berhasil disimpan$/i, 'Catatan internal disimpan'],
    [/^Balasan berhasil dikirim ke merchant$/i, 'Balasan terkirim'],
    [/^Silakan tambahkan minimal 1 penerima.*$/i, 'Pilih minimal 1 penerima'],
    [/^Silakan pilih (?:toko|user) target terlebih dahulu$/i, 'Pilih target terlebih dahulu'],
    [/^Silakan pilih profil katalog yang ingin Anda kelola\.*$/i, 'Pilih profil katalog dahulu'],
    [/^Beralih ke profil katalog "(.*?)"$/i, 'Beralih ke $1'],
    [/^Profil katalog baru "(.*?)" berhasil dibuat!?$/i, 'Katalog $1 dibuat'],
    [/^Profil katalog disinkronkan ke "(.*?)" dari tab lain$/i, 'Profil sinkron ke $1'],
    [/^Tema "(.*?)" berhasil diterapkan & disimpan!?$/i, 'Tema $1 disimpan'],
    [/^Tema "(.*?)" diterapkan secara lokal!?$/i, 'Tema $1 diterapkan'],
    [/^Kata sandi berhasil (?:diperbarui|diatur ulang)! Silakan login\.?$/i, 'Kata sandi diubah. Silakan login'],
    [/^Master whitelist default berhasil disinkronkan$/i, 'Whitelist default disinkronkan'],
  ];

  for (const [pattern, target] of exactReplacements) {
    if (pattern.test(text)) {
      return finalizeTruncatedText(text.replace(pattern, target), maxChars);
    }
  }

  text = text
    .replace(/^Selamat!\s*/i, '')
    .replace(/^Terima kasih!\s*/i, '')
    .replace(/^Terjadi kesalahan (?:koneksi|jaringan|sistem) saat /i, 'Gagal ')
    .replace(/^Terjadi kesalahan saat /i, 'Gagal ')
    .replace(/^Terjadi gangguan saat /i, 'Gagal ')
    .replace(/^Koneksi internet bermasalah\.\s*/i, '')
    .replace(/^Koneksi bermasalah\.\s*/i, '')
    .replace(/^Koneksi terputus saat /i, 'Gagal ')
    .replace(/^Koneksi terputus\.\s*/i, '')
    .replace(/\s+berhasil diterapkan\s*&\s*disimpan!?$/i, ' disimpan')
    .replace(/\s+berhasil disimpan!?$/i, ' disimpan')
    .replace(/\s+berhasil ditambahkan!?$/i, ' ditambahkan')
    .replace(/\s+berhasil diperbarui!?$/i, ' diperbarui')
    .replace(/\s+berhasil dihapus!?$/i, ' dihapus')
    .replace(/\s+berhasil diunggah!?$/i, ' diunggah')
    .replace(/\s+berhasil disalin!?$/i, ' disalin')
    .replace(/\s+ke papan klip!?\.?$/i, '')
    .replace(/\s+ke clipboard!?\.?$/i, '')
    .replace(/\.\s*Silakan coba lagi\.?$/i, '')
    .replace(/\.\s*Periksa jaringan Anda\.?$/i, '')
    .replace(/\s+terlebih dahulu\.?$/i, '')
    .replace(/^Mohon\s+/i, '')
    .replace(/^Silakan\s+/i, '')
    .replace(/^Harap\s+/i, '')
    .replace(/!+$/, '')
    .trim();

  if (text.length > 0) {
    text = text.charAt(0).toUpperCase() + text.slice(1);
  }

  return finalizeTruncatedText(text, maxChars);
}
