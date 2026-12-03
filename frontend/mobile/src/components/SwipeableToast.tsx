import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ShieldCheck, AlertTriangle, MessageSquare, X } from 'lucide-react';

export interface ToastItem {
  message: string;
  type?: 'success' | 'error' | 'info';
  actionLabel?: string;
  onAction?: () => void;
  duration?: number;
}

export function compactToastMessage(msg: string): string {
  if (!msg || typeof msg !== 'string') return '';
  let text = msg.trim();

  const replacements: [RegExp, string][] = [
    [/^Item ini berstatus DIARSIPKAN\. Kuota aktif katalog Anda \(\d+\/\d+\) sudah penuh\..*$/i, 'Kuota penuh, arsipkan item lain'],
    [/^Batas katalog aktif \(\d+ item\) telah tercapai\..*$/i, 'Batas kuota item tercapai'],
    [/^Terima kasih\. Laporan #([A-Za-z0-9\-]+).*ke tim kepatuhan\.*$/i, 'Laporan #$1 terkirim'],
    [/^Terima kasih! Ulasan kepuasan Anda berhasil disimpan\.*$/i, 'Ulasan kepuasan tersimpan'],
    [/^Selamat! Katalog Anda berhasil diaktifkan kembali.*$/i, 'Katalog aktif kembali (45 hari)'],
    [/^Selamat! Katalog Anda telah berhasil di-upgrade.*$/i, 'Katalog di-upgrade ke Pro'],
    [/^Masa aktif katalog berhasil diperpanjang 45 hari!*$/i, 'Masa aktif diperpanjang 45 hari'],
    [/^Aksi dinonaktifkan sementara karena status operasional toko sedang dibekukan\.*$/i, 'Aksi nonaktif: toko dibekukan'],
    [/^Mode Pratinjau: Menguji tautan WhatsApp katalog Anda\.\.\.*$/i, 'Menguji tautan WhatsApp...'],
    [/^Otentikasi Google Berhasil! Silakan lengkapi Informasi Katalog.*$/i, 'Google terhubung, lengkapi data'],
    [/^Gagal mendapatkan informasi email dari Google\..*$/i, 'Gagal akses akun Google'],
    [/^Silakan centang persetujuan Syarat & Ketentuan serta Kebijakan Privasi.*$/i, 'Setujui Syarat & Ketentuan'],
    [/^Formulir banding kepatuhan telah disiapkan secara otomatis\.*$/i, 'Formulir banding disiapkan'],
    [/^Maksimum 5 file screenshot\/gambar per pengiriman\.*$/i, 'Maksimal 5 screenshot'],
    [/^Terjadi kesalahan saat mengunggah gambar screenshot\.*$/i, 'Gagal unggah screenshot'],
    [/^Tautan produk berhasil disalin ke papan klip!*$/i, 'Tautan produk disalin'],
    [/^Nomor kasus #([A-Za-z0-9\-]+) disalin ke clipboard\.*$/i, 'Nomor kasus #$1 disalin'],
    [/^Baris ads\.txt disalin ke clipboard$/i, 'ads.txt disalin'],
    [/^Pengaturan Google AdSense & Analytics berhasil disimpan!*$/i, 'Pengaturan Google disimpan'],
    [/^Pengaturan custom domain berhasil disimpan!*$/i, 'Custom domain disimpan'],
    [/^Tindakan moderasi berhasil diterapkan dan audit trail tercatat$/i, 'Moderasi berhasil diterapkan'],
    [/^Siaran berhasil dihapus dari riwayat publikasi$/i, 'Siaran berhasil dihapus'],
    [/^Siaran pengumuman berhasil disebarkan!$/i, 'Siaran berhasil dikirim'],
    [/^Template preset industri berhasil diterapkan ke profil katalog!$/i, 'Preset industri diterapkan'],
    [/^Nama kategori\/opsi berhasil diubah dan disinkronkan!$/i, 'Nama kategori diubah'],
    [/^Logo berhasil dipilih! Klik "Simpan Pengaturan".*$/i, 'Logo dipilih, klik simpan'],
    [/^⚠️ Logo\/Ikon harus berukuran persegi.*$/i, 'Logo harus persegi (1:1)'],
    [/^Akses ditolak atau sesi Anda telah habis.*$/i, 'Sesi habis, login ulang'],
    [/^Sesi Anda berakhir\. Silakan login kembali.*$/i, 'Sesi habis, login ulang'],
    [/^Koneksi internet terputus\. Gagal memperbarui profil\.*$/i, 'Gagal perbarui profil'],
    [/^Koneksi internet bermasalah\. Gagal menyimpan pengaturan\.*$/i, 'Gagal simpan pengaturan'],
    [/^Koneksi terputus ke server saat mengunggah logo\.*$/i, 'Gagal unggah logo'],
    [/^Koneksi terputus ke server\. Periksa jaringan Anda\.*$/i, 'Koneksi server terputus'],
    [/^Terjadi kesalahan koneksi saat beralih profil katalog$/i, 'Gagal beralih katalog'],
    [/^Terjadi kesalahan saat otentikasi Google SSO\.*$/i, 'Gagal login Google'],
    [/^Terjadi kesalahan saat upgrade plan$/i, 'Gagal upgrade plan'],
    [/^Terjadi kesalahan saat mengunggah gambar\. Silakan login ulang\.*$/i, 'Gagal unggah gambar'],
    [/^Koneksi bermasalah\. Gagal menyimpan artikel\.*$/i, 'Gagal simpan artikel'],
    [/^Koneksi bermasalah\. Gagal menghapus artikel\.*$/i, 'Gagal hapus artikel'],
    [/^Koneksi bermasalah\. Gagal mengirim komentar\.*$/i, 'Gagal kirim komentar'],
    [/^Tidak ada opsi pengganti lain yang tersedia untuk menghapus opsi ini\.*$/i, 'Tidak ada opsi pengganti'],
    [/^Status langganan dan kuota berhasil diperbarui!$/i, 'Status langganan diperbarui'],
    [/^Semua notifikasi telah ditandai dibaca!$/i, 'Semua notifikasi dibaca'],
    [/^Riwayat notifikasi terbaca telah dibersihkan!$/i, 'Riwayat notifikasi dibersihkan'],
    [/^Catatan internal CS berhasil disimpan$/i, 'Catatan internal disimpan'],
    [/^Balasan berhasil dikirim ke merchant$/i, 'Balasan terkirim ke merchant'],
    [/^Silakan tambahkan minimal 1 penerima.*$/i, 'Pilih minimal 1 penerima'],
    [/^Silakan pilih toko target terlebih dahulu$/i, 'Pilih toko target dulu'],
    [/^Silakan pilih user target terlebih dahulu$/i, 'Pilih user target dulu'],
    [/^Silakan pilih profil katalog yang ingin Anda kelola\.*$/i, 'Pilih profil katalog dulu'],
    [/^Beralih ke profil katalog "(.*?)"$/i, 'Beralih ke $1'],
    [/^Profil katalog baru "(.*?)" berhasil dibuat!$/i, 'Katalog $1 dibuat'],
  ];

  for (const [pattern, target] of replacements) {
    if (pattern.test(text)) {
      return text.replace(pattern, target);
    }
  }

  text = text.replace(/^Terjadi kesalahan (koneksi )?saat /i, 'Gagal ');
  text = text.replace(/^Terjadi gangguan saat /i, 'Gagal ');
  text = text.replace(/^Koneksi bermasalah\.\s*/i, '');
  text = text.replace(/^Koneksi terputus\.\s*/i, '');
  text = text.replace(/^Koneksi internet bermasalah\.\s*/i, '');
  text = text.replace(/\s+berhasil disimpan!?$/i, ' disimpan');
  text = text.replace(/\s+berhasil ditambahkan!?$/i, ' ditambahkan');
  text = text.replace(/\s+berhasil diperbarui!?$/i, ' diperbarui');
  text = text.replace(/\s+berhasil dihapus!?$/i, ' dihapus');
  text = text.replace(/\s+berhasil diunggah!?$/i, ' diunggah');
  text = text.replace(/\s+ke papan klip!?$/i, '');
  text = text.replace(/\s+ke clipboard\.?$/i, '');
  text = text.replace(/\.\s*Silakan coba lagi\.?$/i, '');
  text = text.replace(/\.\s*Periksa jaringan Anda\.?$/i, '');
  text = text.replace(/^Mohon\s+/i, '');
  text = text.replace(/^Silakan\s+/i, '');

  if (text.length > 38) {
    const trimmed = text.slice(0, 36);
    const lastSpace = trimmed.lastIndexOf(' ');
    if (lastSpace > 20) {
      text = trimmed.slice(0, lastSpace);
    } else {
      text = trimmed;
    }
  }

  return text;
}

interface SwipeableToastProps {
  toast: ToastItem | null;
  onClose: () => void;
  position?: 'top' | 'bottom';
  className?: string;
}

export const SwipeableToast: React.FC<SwipeableToastProps> = ({
  toast,
  onClose,
  position = 'top',
  className = '',
}) => {
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isEntered, setIsEntered] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [exitDirection, setExitDirection] = useState<'left' | 'right' | 'up' | 'down' | null>(null);

  const startPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const currentPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const remainingTimeRef = useRef<number>(3800);
  const startTimeRef = useRef<number>(Date.now());
  const toastRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const isExitingRef = useRef(isExiting);
  isExitingRef.current = isExiting;

  // Trigger dismiss with smooth exit animation and haptic vibration
  const triggerDismiss = useCallback((dir: 'left' | 'right' | 'up' | 'down') => {
    if (isExitingRef.current) return;
    isExitingRef.current = true;
    setIsDragging(false);
    setIsExiting(true);
    setExitDirection(dir);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (exitTimerRef.current) {
      clearTimeout(exitTimerRef.current);
    }

    // Haptic pulse if supported
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(10);
      }
    } catch {
      // Ignore vibration error on unsupported browsers
    }

    exitTimerRef.current = setTimeout(() => {
      exitTimerRef.current = null;
      onCloseRef.current();
      setIsExiting(false);
      setDragOffset({ x: 0, y: 0 });
      setExitDirection(null);
    }, 210);
  }, []);

  // Setup auto-dismiss timer with pause/resume support
  const startTimer = useCallback((duration: number) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    remainingTimeRef.current = duration;
    startTimeRef.current = Date.now();

    timerRef.current = setTimeout(() => {
      triggerDismiss('up');
    }, duration);
  }, [triggerDismiss]);

  const pauseTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
      const elapsed = Date.now() - startTimeRef.current;
      remainingTimeRef.current = Math.max(800, remainingTimeRef.current - elapsed);
    }
  }, []);

  const resumeTimer = useCallback(() => {
    if (!timerRef.current && !isExitingRef.current && remainingTimeRef.current > 0) {
      startTimeRef.current = Date.now();
      timerRef.current = setTimeout(() => {
        triggerDismiss('up');
      }, remainingTimeRef.current);
    }
  }, [triggerDismiss]);

  // Reset or initialize when toast changes
  useEffect(() => {
    if (toast) {
      if (exitTimerRef.current) {
        clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
      isExitingRef.current = false;
      setIsExiting(false);
      setIsDragging(false);
      setDragOffset({ x: 0, y: 0 });
      setExitDirection(null);
      setIsEntered(false);
      const rafId = requestAnimationFrame(() => setIsEntered(true));
      const defaultDuration = toast.actionLabel ? 6000 : 3800;
      startTimer(toast.duration || defaultDuration);
      return () => {
        cancelAnimationFrame(rafId);
        if (timerRef.current) clearTimeout(timerRef.current);
      };
    } else {
      setIsEntered(false);
      if (timerRef.current) clearTimeout(timerRef.current);
      if (exitTimerRef.current) {
        clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [toast, startTimer]);

  if (!toast) return null;

  const isInteractiveTarget = (target: EventTarget | null) =>
    target instanceof Element && Boolean(target.closest('button, a, input, [role="button"]'));

  // Touch Handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1 || isInteractiveTarget(e.target) || isExitingRef.current) return;
    pauseTimer();
    const touch = e.touches[0];
    startPosRef.current = { x: touch.clientX, y: touch.clientY };
    currentPosRef.current = { x: touch.clientX, y: touch.clientY };
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - startPosRef.current.x;
    const dy = touch.clientY - startPosRef.current.y;

    // Apply slight resistance to vertical drag if position is top and dragged downwards
    let effectiveDy = dy;
    if (position === 'top' && dy > 0) {
      effectiveDy = dy * 0.3; // Rubber-band effect downwards when toast is at top
    }

    currentPosRef.current = { x: touch.clientX, y: touch.clientY };
    setDragOffset({ x: dx, y: effectiveDy });
  };

  const handleTouchEnd = () => {
    if (!isDragging) return;
    setIsDragging(false);

    const dx = dragOffset.x;
    const dy = dragOffset.y;
    const thresholdX = 50;
    const thresholdY = 35;

    // Check if dismissed horizontally or upward
    if (dx > thresholdX) {
      triggerDismiss('right');
    } else if (dx < -thresholdX) {
      triggerDismiss('left');
    } else if (position === 'top' && dy < -thresholdY) {
      triggerDismiss('up');
    } else if (position === 'bottom' && dy > thresholdY) {
      triggerDismiss('down');
    } else {
      // Spring bounce back to origin
      setDragOffset({ x: 0, y: 0 });
      resumeTimer();
    }
  };

  // Mouse Handlers (for desktop testing or hybrid devices)
  const handleMouseDown = (e: React.MouseEvent) => {
    // Only left click and never capture clicks on buttons/links
    if (e.button !== 0 || isInteractiveTarget(e.target) || isExitingRef.current) return;
    pauseTimer();
    startPosRef.current = { x: e.clientX, y: e.clientY };
    currentPosRef.current = { x: e.clientX, y: e.clientY };
    setIsDragging(true);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - startPosRef.current.x;
    const dy = e.clientY - startPosRef.current.y;

    let effectiveDy = dy;
    if (position === 'top' && dy > 0) {
      effectiveDy = dy * 0.3;
    }

    currentPosRef.current = { x: e.clientX, y: e.clientY };
    setDragOffset({ x: dx, y: effectiveDy });
  };

  const handleMouseUp = () => {
    if (!isDragging) return;
    setIsDragging(false);

    const dx = dragOffset.x;
    const dy = dragOffset.y;
    const thresholdX = 50;
    const thresholdY = 35;

    if (dx > thresholdX) {
      triggerDismiss('right');
    } else if (dx < -thresholdX) {
      triggerDismiss('left');
    } else if (position === 'top' && dy < -thresholdY) {
      triggerDismiss('up');
    } else if (position === 'bottom' && dy > thresholdY) {
      triggerDismiss('down');
    } else {
      setDragOffset({ x: 0, y: 0 });
      resumeTimer();
    }
  };

  // Compute dynamic styling based on gesture state
  const getTransform = () => {
    if (!isEntered && !isExiting) {
      return position === 'top'
        ? 'translateX(-50%) translateY(-16px) scale(0.96)'
        : 'translateX(-50%) translateY(16px) scale(0.96)';
    }

    if (isExiting) {
      switch (exitDirection) {
        case 'right':
          return 'translateX(120vw) translateY(0) rotate(12deg)';
        case 'left':
          return 'translateX(-120vw) translateY(0) rotate(-12deg)';
        case 'up':
          return 'translateX(-50%) translateY(-80px) scale(0.9)';
        case 'down':
          return 'translateX(-50%) translateY(80px) scale(0.9)';
        default:
          return 'translateX(-50%) translateY(-50px) scale(0.92)';
      }
    }

    if (isDragging) {
      const rotation = dragOffset.x * 0.05;
      return `translate(calc(-50% + ${dragOffset.x}px), ${dragOffset.y}px) rotate(${rotation}deg)`;
    }

    return 'translateX(-50%) translateY(0) scale(1) rotate(0deg)';
  };

  const getOpacity = () => {
    if (!isEntered && !isExiting) return 0;
    if (isExiting) return 0;
    if (isDragging) {
      const distance = Math.sqrt(dragOffset.x * dragOffset.x + dragOffset.y * dragOffset.y);
      return Math.max(0.2, 1 - distance / 160);
    }
    return 1;
  };

  const isSuccess = toast.type === 'success' || !toast.type;
  const isInfo = toast.type === 'info';

  const accentColor = isSuccess ? '#10b981' : isInfo ? '#0ea5e9' : '#ef4444';
  const accentBg = isSuccess
    ? 'rgba(16, 185, 129, 0.16)'
    : isInfo
    ? 'rgba(14, 165, 233, 0.16)'
    : 'rgba(239, 68, 68, 0.16)';
  const bgColor = `color-mix(in srgb, var(--bg-card, #0f172a) 92%, ${accentColor} 8%)`;

  const borderColor = isSuccess
    ? 'rgba(16, 185, 129, 0.5)'
    : isInfo
    ? 'rgba(14, 165, 233, 0.5)'
    : 'rgba(239, 68, 68, 0.55)';

  const glowShadow = isSuccess
    ? '0 14px 30px -6px rgba(0, 0, 0, 0.28), 0 0 0 1px rgba(16, 185, 129, 0.18)'
    : isInfo
    ? '0 14px 30px -6px rgba(0, 0, 0, 0.28), 0 0 0 1px rgba(14, 165, 233, 0.18)'
    : '0 14px 30px -6px rgba(0, 0, 0, 0.28), 0 0 0 1px rgba(239, 68, 68, 0.2)';

  return (
    <div
      ref={toastRef}
      role="alert"
      aria-live="assertive"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      className={`swipeable-toast ${className}`}
      style={{
        position: 'fixed',
        top: position === 'top' ? '18px' : 'auto',
        bottom: position === 'bottom' ? '20px' : 'auto',
        left: '50%',
        transform: getTransform(),
        opacity: getOpacity(),
        transition: isDragging
          ? 'none'
          : isExiting
          ? 'transform 0.21s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.21s cubic-bezier(0.4, 0, 0.2, 1)'
          : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.22s ease',
        zIndex: 999999,
        padding: '0.52rem 0.65rem 0.52rem 0.72rem',
        borderRadius: '1rem',
        backgroundColor: bgColor,
        color: 'var(--text-primary, #f8fafc)',
        fontSize: '0.8rem',
        fontWeight: 700,
        boxShadow: glowShadow,
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.55rem',
        backdropFilter: 'blur(18px)',
        WebkitBackdropFilter: 'blur(18px)',
        border: `1.5px solid ${borderColor}`,
        maxWidth: 'min(92vw, 420px)',
        width: 'max-content',
        boxSizing: 'border-box',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        touchAction: 'none',
        cursor: isDragging ? 'grabbing' : 'grab',
      }}
    >
      {/* Semantic Icon Badge */}
      <div
        style={{
          width: '28px',
          height: '28px',
          borderRadius: '0.6rem',
          backgroundColor: accentBg,
          border: `1px solid ${borderColor}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {isSuccess ? (
          <ShieldCheck size={16} style={{ color: accentColor }} />
        ) : isInfo ? (
          <MessageSquare size={16} style={{ color: accentColor }} />
        ) : (
          <AlertTriangle size={16} style={{ color: accentColor }} />
        )}
      </div>

      {/* Message text */}
      <span
        style={{
          letterSpacing: '0.01em',
          lineHeight: 1.35,
          whiteSpace: 'normal',
          overflowWrap: 'break-word',
          textAlign: 'left',
          minWidth: 0
        }}
      >
        {compactToastMessage(toast.message)}
      </span>

      {/* Action button if provided */}
      {toast.actionLabel && toast.onAction && (
        <button
          type="button"
          onTouchStart={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            toast.onAction?.();
            triggerDismiss('right');
          }}
          style={{
            background: accentBg,
            border: `1px solid ${borderColor}`,
            color: accentColor,
            padding: '0.28rem 0.65rem',
            borderRadius: '0.65rem',
            fontSize: '0.72rem',
            fontWeight: 800,
            cursor: 'pointer',
            marginLeft: '0.15rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.25rem',
            flexShrink: 0,
            minHeight: '32px',
            transition: 'background 0.2s ease',
          }}
        >
          {toast.actionLabel}
        </button>
      )}

      {/* Close button that triggers dismiss immediately without bubbling to drag handlers */}
      <button
        type="button"
        onTouchStart={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          triggerDismiss('right');
        }}
        aria-label="Tutup Notifikasi"
        title="Tutup (bisa juga diusap)"
        style={{
          background: 'rgba(148, 163, 184, 0.14)',
          border: '1px solid var(--border-light, rgba(148, 163, 184, 0.25))',
          color: 'var(--text-secondary, #cbd5e1)',
          padding: 0,
          width: '34px',
          height: '34px',
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '0.6rem',
          flexShrink: 0,
          touchAction: 'manipulation',
          transition: 'color 0.15s ease, background-color 0.15s ease',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.color = 'var(--text-primary, #ffffff)';
          e.currentTarget.style.backgroundColor = 'rgba(148, 163, 184, 0.26)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.color = 'var(--text-secondary, #cbd5e1)';
          e.currentTarget.style.backgroundColor = 'rgba(148, 163, 184, 0.14)';
        }}
      >
        <X size={15} />
      </button>
    </div>
  );
};
