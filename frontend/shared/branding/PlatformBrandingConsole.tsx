import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Globe,
  Image as ImageIcon,
  Info,
  Loader2,
  Mail,
  Monitor,
  Moon,
  RotateCcw,
  Save,
  ShieldCheck,
  Smartphone,
  Store,
  Sun,
  Tablet,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  dispatchPlatformBrandingUpdated,
  PLATFORM_BRANDING_KEYS,
  type PlatformBrandingKey,
  type PlatformBrandingVariant,
  resolveBrandingAssetSrc,
  resolvePlatformBranding,
} from './platformBranding';
import { rollbackUploadedStorageObject } from '../upload/deferredImageUpload';

export interface PlatformBrandingConsoleProps {
  token: string;
  apiBaseUrl?: string;
  isDark: boolean;
  device?: 'desktop' | 'tablet' | 'mobile';
  canEdit?: boolean;
  showToast?: (type: 'success' | 'error' | 'info', msg: string) => void;
  onSaved?: (updatedSettings: Record<string, string>) => void;
}

interface BrandingSlotSpec {
  key: PlatformBrandingKey;
  variant: PlatformBrandingVariant;
  title: string;
  subtitle: string;
  recommendedSize: string;
  acceptedFormats: string;
  placements: string[];
  checkerboardHint: 'light' | 'dark';
  icon: React.ReactNode;
}

const BRANDING_SLOT_SPECS: BrandingSlotSpec[] = [
  {
    key: 'platform_logo_primary_url',
    variant: 'primary',
    title: 'Logo Utama Platform & Admin (Mode Terang)',
    subtitle: 'Logo seragam untuk Konsol Admin Pengelola (Desktop, Tablet, Mobile) di mode terang, portal login/daftar, & fallback landing.',
    recommendedSize: 'Tinggi 120–240 px, lebar proporsional (PNG transparan, maks 1024x512 px)',
    acceptedFormats: 'PNG transparan disarankan (WebP/JPG didukung)',
    placements: ['Konsol Admin (Desktop/Tablet/Mobile)', 'Portal /login & /register', 'Footer & Loading', 'Fallback Landing'],
    checkerboardHint: 'light',
    icon: <Sun size={18} strokeWidth={1.75} />,
  },
  {
    key: 'platform_logo_dark_url',
    variant: 'dark',
    title: 'Logo Mode Gelap / Dark Sidebar Admin',
    subtitle: 'Logo seragam Konsol Admin Pengelola saat Mode Gelap aktif pada Desktop, Tablet, maupun Mobile (opsional, fallback ke Logo Utama).',
    recommendedSize: 'Tinggi 120–240 px, PNG transparan aksen putih/terang (maks 1024x512 px)',
    acceptedFormats: 'PNG transparan',
    placements: ['Sidebar & Header Admin Mode Gelap (3 Device)', 'Fallback Email Gelap'],
    checkerboardHint: 'dark',
    icon: <Moon size={18} strokeWidth={1.75} />,
  },
  {
    key: 'platform_logo_landing_desktop_url',
    variant: 'landing_desktop',
    title: 'Logo Header Landing Publik (Desktop)',
    subtitle: 'Tampil khusus di bar navigasi atas halaman publik versi Desktop (>= 1024 px). Opsional, fallback ke Logo Utama jika kosong.',
    recommendedSize: 'Logo horizontal lebar proporsional (maks 1024x512 px, PNG transparan)',
    acceptedFormats: 'PNG / WebP transparan disarankan',
    placements: ['Header Landing Publik Desktop (>= 1024px)'],
    checkerboardHint: 'light',
    icon: <Monitor size={18} strokeWidth={1.75} />,
  },
  {
    key: 'platform_logo_landing_tablet_url',
    variant: 'landing_tablet',
    title: 'Logo Header Landing Publik (Tablet)',
    subtitle: 'Tampil khusus di bar navigasi atas halaman publik versi Tablet (768–1023 px). Opsional, fallback ke Logo Utama jika kosong.',
    recommendedSize: 'Logo horizontal sedang / proporsional (maks 768x384 px, PNG transparan)',
    acceptedFormats: 'PNG / WebP transparan disarankan',
    placements: ['Header Landing Publik Tablet (Mini & Pro)'],
    checkerboardHint: 'light',
    icon: <Tablet size={18} strokeWidth={1.75} />,
  },
  {
    key: 'platform_logo_landing_mobile_url',
    variant: 'landing_mobile',
    title: 'Logo Header Landing Publik (Mobile)',
    subtitle: 'Tampil khusus di header publik versi Mobile (< 768 px) agar pas di layar sempit. Opsional, fallback ke Logo Utama jika kosong.',
    recommendedSize: 'Logo ringkas / wordmark padat (maks 512x256 px, PNG transparan)',
    acceptedFormats: 'PNG / WebP transparan disarankan',
    placements: ['Header Landing Publik Mobile (< 768px)'],
    checkerboardHint: 'light',
    icon: <Smartphone size={18} strokeWidth={1.75} />,
  },
  {
    key: 'platform_favicon_url',
    variant: 'favicon',
    title: 'Favicon & Pratinjau Tautan',
    subtitle: 'Ikon ini juga muncul saat tautan Catavor dibagikan di aplikasi chat atau media sosial. Jika kosong, Catavor memakai logo utama atau ikon bawaan.',
    recommendedSize: 'Persegi 1:1 (128x128 px atau 256x256 px, maks 256x256 px)',
    acceptedFormats: 'PNG transparan persegi',
    placements: ['Tab Browser (/favicon.ico)', 'Pratinjau Tautan Platform', 'Apple Touch Icon', 'Ikon Notifikasi Browser'],
    checkerboardHint: 'light',
    icon: <Globe size={18} strokeWidth={1.75} />,
  },
  {
    key: 'platform_logo_email_url',
    variant: 'email',
    title: 'Logo Header Email Platform',
    subtitle: 'Ditampilkan di header email OTP, billing langganan, transaksi, & notifikasi kepatuhan.',
    recommendedSize: 'Lebar 240–480 px, tinggi 64–120 px (PNG/JPG non-SVG agar lolos blokir Gmail/Outlook)',
    acceptedFormats: 'PNG atau JPG raster (maks 600x240 px)',
    placements: ['Email Kode OTP', 'Email Transaksi & Rekber', 'Email Invoice & Tagihan'],
    checkerboardHint: 'dark',
    icon: <Mail size={18} strokeWidth={1.75} />,
  },
];

type BrandingFormState = Record<PlatformBrandingKey, string>;

const buildEmptyBrandingForm = (source?: Record<string, any> | null): BrandingFormState => {
  const next = {} as BrandingFormState;
  PLATFORM_BRANDING_KEYS.forEach((key) => {
    next[key] = String(source?.[key] || '').trim();
  });
  return next;
};

const EMPTY_FORM: BrandingFormState = buildEmptyBrandingForm();

export const PlatformBrandingConsole: React.FC<PlatformBrandingConsoleProps> = ({
  token,
  apiBaseUrl = '/api',
  isDark,
  device = 'desktop',
  canEdit = true,
  showToast,
  onSaved,
}) => {
  const [savedValues, setSavedValues] = useState<BrandingFormState>(EMPTY_FORM);
  const [formValues, setFormValues] = useState<BrandingFormState>(EMPTY_FORM);
  const [siteTitle, setSiteTitle] = useState<string>('Catavor');
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [uploadingVariant, setUploadingVariant] = useState<PlatformBrandingVariant | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const fileInputRefs = useRef<Partial<Record<PlatformBrandingVariant, HTMLInputElement | null>>>({});
  const showToastRef = useRef(showToast);
  const onSavedRef = useRef(onSaved);
  useLayoutEffect(() => {
    showToastRef.current = showToast;
    onSavedRef.current = onSaved;
  });

  const notify = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    setFeedback({ type, message });
    showToastRef.current?.(type, message);
  }, []);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const endpoint = token ? `${apiBaseUrl}/admin/settings` : `${apiBaseUrl}/settings`;
      const res = await fetch(endpoint, {
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || json?.message || 'Gagal memuat konfigurasi branding platform');
      }
      const data = (json.data || {}) as Record<string, string>;
      const next = buildEmptyBrandingForm(data);
      setSavedValues(next);
      setFormValues(next);
      if (data.store_title) {
        setSiteTitle(String(data.store_title).trim() || 'Catavor');
      }
    } catch (err: any) {
      notify('error', err?.message || 'Gagal memuat pengaturan logo platform');
    } finally {
      setLoading(false);
    }
  }, [apiBaseUrl, token, notify]);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) {
        void loadSettings();
      }
    });
    const handleExternalRefresh = () => {
      void loadSettings();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('catavor:refresh-branding', handleExternalRefresh);
    }
    return () => {
      cancelled = true;
      if (typeof window !== 'undefined') {
        window.removeEventListener('catavor:refresh-branding', handleExternalRefresh);
      }
    };
  }, [loadSettings]);

  const isDirty = useMemo(
    () => PLATFORM_BRANDING_KEYS.some((key) => (formValues[key] || '') !== (savedValues[key] || '')),
    [formValues, savedValues],
  );

  const previewConfig = useMemo(
    () =>
      resolvePlatformBranding({
        ...formValues,
        store_title: siteTitle,
      }),
    [formValues, siteTitle],
  );

  const lightLogoPreview = resolveBrandingAssetSrc(previewConfig, 'light');
  const darkLogoPreview = resolveBrandingAssetSrc(previewConfig, 'dark');
  const landingDesktopPreview = resolveBrandingAssetSrc(previewConfig, 'landing_desktop');
  const landingTabletPreview = resolveBrandingAssetSrc(previewConfig, 'landing_tablet');
  const landingMobilePreview = resolveBrandingAssetSrc(previewConfig, 'landing_mobile');
  const faviconPreview = resolveBrandingAssetSrc(previewConfig, 'favicon');
  const emailLogoPreview = resolveBrandingAssetSrc(previewConfig, 'email');

  const persistBrandingPatch = useCallback(
    async (patch: Partial<BrandingFormState>, successMsg: string) => {
      const payload: Record<string, string> = {};
      (Object.keys(patch) as PlatformBrandingKey[]).forEach((key) => {
        payload[key] = String(patch[key] ?? '').trim();
      });

      const res = await fetch(`${apiBaseUrl}/admin/settings`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || json?.message || 'Gagal menyimpan konfigurasi branding');
      }

      setSavedValues((prevSaved) => {
        const nextSaved = { ...prevSaved, ...payload };
        dispatchPlatformBrandingUpdated({ ...nextSaved, store_title: siteTitle });
        onSavedRef.current?.(nextSaved);
        return nextSaved;
      });
      setFormValues((prevForm) => ({ ...prevForm, ...payload }));
      notify('success', successMsg);
    },
    [apiBaseUrl, siteTitle, notify],
  );

  const handleUploadFile = async (spec: BrandingSlotSpec, file: File | null) => {
    if (!file || !canEdit) return;
    if (!file.type.startsWith('image/')) {
      notify('error', 'Berkas harus berupa gambar (PNG, WebP, atau JPG).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      notify('error', 'Ukuran berkas melebihi batas maksimum 5 MB.');
      return;
    }

    setUploadingVariant(spec.variant);
    setFeedback(null);
    let uploadedKey = '';
    try {
      const formData = new FormData();
      formData.append('image', file);
      const res = await fetch(
        `${apiBaseUrl}/admin/storage/upload?category=platform_branding&variant=${encodeURIComponent(spec.variant)}`,
        {
          method: 'POST',
          credentials: 'include',
          body: formData,
        },
      );
      const json = await res.json();
      if (!res.ok || !json?.success || !json?.url) {
        throw new Error(json?.error || json?.message || 'Gagal mengunggah aset branding ke R2/Storage');
      }

      uploadedKey = String(json.key || json.storage_key || '').trim();
      const uploadedUrl = String(json.url).trim();
      await persistBrandingPatch(
        { [spec.key]: uploadedUrl },
        `${spec.title} berhasil diunggah ke ${json.storage_driver === 's3' ? 'Cloudflare R2' : 'Storage'} dan langsung aktif.`,
      );
    } catch (err: any) {
      if (uploadedKey) {
        await rollbackUploadedStorageObject({
          key: uploadedKey,
          apiBase: `${apiBaseUrl}/admin`,
        });
      }
      notify('error', err?.message || 'Gagal mengunggah gambar');
    } finally {
      setUploadingVariant(null);
      const inputEl = fileInputRefs.current[spec.variant];
      if (inputEl) inputEl.value = '';
    }
  };

  const handleClearSlot = async (spec: BrandingSlotSpec) => {
    if (!canEdit || saving || uploadingVariant) return;
    setUploadingVariant(spec.variant);
    setFeedback(null);
    try {
      await persistBrandingPatch(
        { [spec.key]: '' },
        `${spec.title} berhasil dikosongkan dan dikembalikan ke fallback bawaan.`,
      );
    } catch (err: any) {
      notify('error', err?.message || 'Gagal menghapus logo');
    } finally {
      setUploadingVariant(null);
    }
  };

  const handleSave = async () => {
    if (!canEdit || saving) return;
    setSaving(true);
    setFeedback(null);
    try {
      const patch = buildEmptyBrandingForm(formValues);
      await persistBrandingPatch(
        patch,
        'Branding & logo platform berhasil disimpan dan diterapkan ke seluruh halaman & email.',
      );
    } catch (err: any) {
      notify('error', err?.message || 'Gagal menyimpan branding platform');
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    setFormValues({ ...savedValues });
    setFeedback(null);
  };

  const isMobile = device === 'mobile';
  const isTablet = device === 'tablet';

  // Calibrated Slate/Zinc surface tokens
  const cardBg = isDark ? '#111827' : '#ffffff';
  const subCardBg = isDark ? '#0f172a' : '#f8fafc';
  const borderCol = isDark ? 'rgba(148, 163, 184, 0.16)' : '#e2e8f0';
  const textPri = isDark ? '#f8fafc' : '#0f172a';
  const textSec = isDark ? '#cbd5e1' : '#475569';
  const textMut = isDark ? '#94a3b8' : '#475569';
  const accentBg = isDark ? 'rgba(14, 165, 233, 0.14)' : '#e0f2fe';
  const accentText = isDark ? '#38bdf8' : '#0369a1';

  const cardGridCols = isMobile ? '1fr' : 'repeat(auto-fit, minmax(320px, 1fr))';
  const previewGridCols = isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? '16px' : '20px', maxWidth: '1320px' }}>
      {/* Action & Status Bar */}
      <div
        style={{
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          alignItems: isMobile ? 'stretch' : 'center',
          justifyContent: 'space-between',
          gap: '12px',
          padding: isMobile ? '14px' : '18px 20px',
          borderRadius: '14px',
          backgroundColor: cardBg,
          border: `1px solid ${borderCol}`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '10px',
              backgroundColor: accentBg,
              color: accentText,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <ImageIcon size={20} strokeWidth={1.75} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <h2 style={{ margin: 0, fontSize: isMobile ? '1rem' : '1.08rem', fontWeight: 700, color: textPri }}>
                Identitas Visual & Logo Platform Catavor
              </h2>
              {isDirty ? (
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '999px',
                    backgroundColor: isDark ? 'rgba(245, 158, 11, 0.16)' : '#fef3c7',
                    color: isDark ? '#fbbf24' : '#b45309',
                    border: `1px solid ${isDark ? 'rgba(245, 158, 11, 0.3)' : '#fde68a'}`,
                  }}
                >
                  Perubahan URL manual belum disimpan
                </span>
              ) : (
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '999px',
                    backgroundColor: isDark ? 'rgba(16, 185, 129, 0.14)' : '#ecfdf5',
                    color: isDark ? '#6ee7b7' : '#047857',
                    border: `1px solid ${isDark ? 'rgba(16, 185, 129, 0.3)' : '#a7f3d0'}`,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <CheckCircle2 size={12} />
                  Tersimpan Otomatis saat Unggah
                </span>
              )}
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: textMut, lineHeight: 1.45 }}>
              Unggah atau ganti logo akan langsung tersimpan ke Cloudflare R2 &amp; database dan aktif seketika di Desktop,
              Tablet, Mobile, tab browser, dan header email.
            </p>
          </div>
        </div>

        {(isDirty || canEdit) && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '8px',
            justifyContent: isMobile ? 'stretch' : 'flex-end',
          }}
        >
          {isDirty && (
            <button
              type="button"
              onClick={handleDiscard}
              disabled={saving}
              style={{
                minHeight: '42px',
                padding: '0 14px',
                borderRadius: '10px',
                border: `1px solid ${borderCol}`,
                backgroundColor: 'transparent',
                color: textSec,
                fontWeight: 600,
                fontSize: '0.84rem',
                cursor: saving ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
              }}
            >
              <RotateCcw size={15} />
              Batalkan
            </button>
          )}

          {canEdit && isDirty && (
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || loading}
              style={{
                minHeight: '42px',
                padding: '0 18px',
                borderRadius: '10px',
                border: 'none',
                backgroundColor: '#0369a1',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.85rem',
                cursor: saving || loading ? 'not-allowed' : 'pointer',
                opacity: saving || loading ? 0.7 : 1,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                flex: isMobile ? 1 : undefined,
              }}
            >
              {saving ? <Loader2 size={16} /> : <Save size={16} />}
              {saving ? 'Menyimpan...' : 'Simpan URL Manual'}
            </button>
          )}
        </div>
        )}
      </div>

      {!canEdit && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '12px 14px',
            borderRadius: '10px',
            backgroundColor: isDark ? 'rgba(59, 130, 246, 0.12)' : '#eff6ff',
            border: `1px solid ${isDark ? 'rgba(59, 130, 246, 0.25)' : '#bfdbfe'}`,
            color: isDark ? '#93c5fd' : '#1d4ed8',
            fontSize: '0.84rem',
            fontWeight: 500,
          }}
        >
          <ShieldCheck size={17} style={{ flexShrink: 0 }} />
          <span>Mode baca saja: Anda perlu izin kelola konfigurasi sistem untuk mengubah logo platform.</span>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
            padding: '12px 14px',
            borderRadius: '10px',
            backgroundColor:
              feedback.type === 'success'
                ? isDark
                  ? 'rgba(16, 185, 129, 0.14)'
                  : '#ecfdf5'
                : feedback.type === 'error'
                  ? isDark
                    ? 'rgba(239, 68, 68, 0.14)'
                    : '#fef2f2'
                  : isDark
                    ? 'rgba(56, 189, 248, 0.14)'
                    : '#f0f9ff',
            border: `1px solid ${
              feedback.type === 'success'
                ? isDark
                  ? 'rgba(16, 185, 129, 0.35)'
                  : '#a7f3d0'
                : feedback.type === 'error'
                  ? isDark
                    ? 'rgba(239, 68, 68, 0.35)'
                    : '#fecaca'
                  : isDark
                    ? 'rgba(56, 189, 248, 0.35)'
                    : '#bae6fd'
            }`,
            color:
              feedback.type === 'success'
                ? isDark
                  ? '#6ee7b7'
                  : '#065f46'
                : feedback.type === 'error'
                  ? isDark
                    ? '#fca5a5'
                    : '#991b1b'
                  : isDark
                    ? '#7dd3fc'
                    : '#0369a1',
            fontSize: '0.85rem',
            fontWeight: 500,
          }}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: '2px' }} />
          ) : feedback.type === 'error' ? (
            <AlertCircle size={17} style={{ flexShrink: 0, marginTop: '2px' }} />
          ) : (
            <Info size={17} style={{ flexShrink: 0, marginTop: '2px' }} />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Live Preview Grid */}
      <div
        style={{
          padding: isMobile ? '14px' : '18px 20px',
          borderRadius: '14px',
          backgroundColor: cardBg,
          border: `1px solid ${borderCol}`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
          <Eye size={17} color={accentText} />
          <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 700, color: textPri }}>
            Pratinjau Penempatan Langsung (Real-Time)
          </h3>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: previewGridCols, gap: '12px' }}>
          {/* 1. Preview Header Landing Desktop */}
          <div style={{ borderRadius: '10px', border: `1px solid ${borderCol}`, overflow: 'hidden', backgroundColor: '#ffffff' }}>
            <div
              style={{
                padding: '7px 12px',
                borderBottom: '1px solid #e2e8f0',
                backgroundColor: '#f8fafc',
                fontSize: '0.74rem',
                fontWeight: 700,
                color: '#475569',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Monitor size={13} /> Header Landing Desktop (&ge; 1024px)
            </div>
            <div style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                {landingDesktopPreview ? (
                  <img
                    src={landingDesktopPreview}
                    alt="Preview Header Landing Desktop"
                    style={{ height: '30px', maxWidth: '170px', objectFit: 'contain', display: 'block' }}
                  />
                ) : (
                  <span style={{ fontWeight: 900, fontSize: '1.05rem', color: '#0f172a', letterSpacing: '-0.02em' }}>
                    {siteTitle}
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '0.7rem', color: '#475569', fontWeight: 600 }}>Fitur · Harga</span>
                <span
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    padding: '4px 9px',
                    borderRadius: '6px',
                    backgroundColor: '#0f172a',
                    color: '#ffffff',
                  }}
                >
                  Masuk
                </span>
              </div>
            </div>
          </div>

          {/* 2. Preview Header Landing Tablet */}
          <div style={{ borderRadius: '10px', border: `1px solid ${borderCol}`, overflow: 'hidden', backgroundColor: '#ffffff' }}>
            <div
              style={{
                padding: '7px 12px',
                borderBottom: '1px solid #e2e8f0',
                backgroundColor: '#f8fafc',
                fontSize: '0.74rem',
                fontWeight: 700,
                color: '#475569',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Tablet size={13} /> Header Landing Tablet (768–1023px)
            </div>
            <div style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                {landingTabletPreview ? (
                  <img
                    src={landingTabletPreview}
                    alt="Preview Header Landing Tablet"
                    style={{ height: '28px', maxWidth: '148px', objectFit: 'contain', display: 'block' }}
                  />
                ) : (
                  <span style={{ fontWeight: 900, fontSize: '0.98rem', color: '#0f172a', letterSpacing: '-0.02em' }}>
                    {siteTitle}
                  </span>
                )}
              </div>
              <span
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  padding: '4px 9px',
                  borderRadius: '6px',
                  backgroundColor: '#0f172a',
                  color: '#ffffff',
                }}
              >
                Masuk
              </span>
            </div>
          </div>

          {/* 3. Preview Header Landing Mobile */}
          <div style={{ borderRadius: '10px', border: `1px solid ${borderCol}`, overflow: 'hidden', backgroundColor: '#ffffff' }}>
            <div
              style={{
                padding: '7px 12px',
                borderBottom: '1px solid #e2e8f0',
                backgroundColor: '#f8fafc',
                fontSize: '0.74rem',
                fontWeight: 700,
                color: '#475569',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Smartphone size={13} /> Header Landing Mobile (&lt; 768px)
            </div>
            <div style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                {landingMobilePreview ? (
                  <img
                    src={landingMobilePreview}
                    alt="Preview Header Landing Mobile"
                    style={{ height: '26px', maxWidth: '128px', objectFit: 'contain', display: 'block' }}
                  />
                ) : (
                  <span style={{ fontWeight: 800, fontSize: '0.95rem', color: '#0f172a' }}>{siteTitle}</span>
                )}
              </div>
              <span
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  padding: '4px 9px',
                  borderRadius: '6px',
                  backgroundColor: '#0f172a',
                  color: '#ffffff',
                }}
              >
                Masuk
              </span>
            </div>
          </div>

          {/* 4. Preview Konsol Admin Pengelola (Seragam 3 Device: Terang & Gelap) */}
          <div style={{ borderRadius: '10px', border: `1px solid ${borderCol}`, overflow: 'hidden', backgroundColor: '#0c111e' }}>
            <div
              style={{
                padding: '7px 12px',
                borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
                backgroundColor: '#111827',
                fontSize: '0.74rem',
                fontWeight: 700,
                color: '#cbd5e1',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Moon size={13} /> Konsol Admin Pengelola (Seragam 3 Device)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
              <div
                style={{
                  padding: '10px 12px',
                  backgroundColor: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '6px',
                  borderRight: '1px solid #e2e8f0',
                }}
              >
                {lightLogoPreview ? (
                  <img
                    src={lightLogoPreview}
                    alt="Preview Admin Terang"
                    style={{ height: '24px', maxWidth: '100%', objectFit: 'contain', display: 'block' }}
                  />
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Store size={15} color="#2563eb" />
                    <span style={{ fontWeight: 800, fontSize: '0.8rem', color: '#0f172a' }}>{siteTitle}</span>
                  </div>
                )}
              </div>
              <div
                style={{
                  padding: '10px 12px',
                  backgroundColor: '#0c111e',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '6px',
                }}
              >
                {darkLogoPreview ? (
                  <img
                    src={darkLogoPreview}
                    alt="Preview Admin Gelap"
                    style={{ height: '24px', maxWidth: '100%', objectFit: 'contain', display: 'block' }}
                  />
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Store size={15} color="#38bdf8" />
                    <span style={{ fontWeight: 800, fontSize: '0.8rem', color: '#f8fafc' }}>{siteTitle}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 5. Preview Tab Browser */}
          <div style={{ borderRadius: '10px', border: `1px solid ${borderCol}`, overflow: 'hidden', backgroundColor: subCardBg }}>
            <div
              style={{
                padding: '7px 12px',
                borderBottom: `1px solid ${borderCol}`,
                fontSize: '0.74rem',
                fontWeight: 700,
                color: textSec,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Globe size={13} /> Tab Browser & Ikon Notifikasi
            </div>
            <div style={{ padding: '12px 14px' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  maxWidth: '100%',
                  padding: '7px 12px',
                  borderRadius: '8px 8px 0 0',
                  backgroundColor: isDark ? '#1e293b' : '#ffffff',
                  border: `1px solid ${borderCol}`,
                  borderBottom: 'none',
                }}
              >
                {faviconPreview ? (
                  <img
                    src={faviconPreview}
                    alt="Preview Favicon"
                    style={{ width: '16px', height: '16px', objectFit: 'contain', borderRadius: '3px', flexShrink: 0 }}
                  />
                ) : (
                  <Globe size={15} color={accentText} style={{ flexShrink: 0 }} />
                )}
                <span
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    color: textPri,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {siteTitle} — Platform Katalog & Rekber
                </span>
              </div>
            </div>
          </div>

          {/* 4. Preview Email Header */}
          <div style={{ borderRadius: '10px', border: `1px solid ${borderCol}`, overflow: 'hidden', backgroundColor: '#ffffff' }}>
            <div
              style={{
                padding: '7px 12px',
                borderBottom: '1px solid #e2e8f0',
                backgroundColor: '#f8fafc',
                fontSize: '0.74rem',
                fontWeight: 700,
                color: '#475569',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Mail size={13} /> Header Email Transaksi & OTP
            </div>
            <div
              style={{
                padding: '14px 16px',
                backgroundColor: '#0f172a',
                backgroundImage: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: '4px',
              }}
            >
              {emailLogoPreview ? (
                <img
                  src={emailLogoPreview}
                  alt="Preview Header Email"
                  style={{ height: '30px', maxWidth: '180px', objectFit: 'contain', display: 'block' }}
                />
              ) : (
                <span style={{ fontSize: '0.98rem', fontWeight: 800, letterSpacing: '1.2px', color: '#ffffff' }}>
                  {siteTitle.toUpperCase()}
                </span>
              )}
              <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Platform Katalog Digital & Rekber Terpadu</span>
            </div>
          </div>
        </div>
      </div>

      {/* Upload Cards Grid */}
      {loading ? (
        <div
          style={{
            padding: '36px 20px',
            borderRadius: '14px',
            border: `1px solid ${borderCol}`,
            backgroundColor: cardBg,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px',
            color: textMut,
          }}
        >
          <Loader2 size={18} />
          <span>Memuat slot branding platform...</span>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: cardGridCols, gap: isTablet ? '14px' : '16px' }}>
          {BRANDING_SLOT_SPECS.map((spec) => {
            const currentUrl = formValues[spec.key] || '';
            const isUploading = uploadingVariant === spec.variant;
            const slotChanged = currentUrl !== (savedValues[spec.key] || '');

            const previewSurfaceStyle: React.CSSProperties =
              spec.checkerboardHint === 'dark'
                ? {
                    backgroundColor: '#0f172a',
                    backgroundImage:
                      'linear-gradient(45deg, rgba(255,255,255,0.04) 25%, transparent 25%), linear-gradient(-45deg, rgba(255,255,255,0.04) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.04) 75%), linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.04) 75%)',
                    backgroundSize: '16px 16px',
                    backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                  }
                : {
                    backgroundColor: '#f8fafc',
                    backgroundImage:
                      'linear-gradient(45deg, rgba(15,23,42,0.05) 25%, transparent 25%), linear-gradient(-45deg, rgba(15,23,42,0.05) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(15,23,42,0.05) 75%), linear-gradient(-45deg, transparent 75%, rgba(15,23,42,0.05) 75%)',
                    backgroundSize: '16px 16px',
                    backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                  };

            return (
              <div
                key={spec.key}
                style={{
                  borderRadius: '14px',
                  backgroundColor: cardBg,
                  border: `1px solid ${slotChanged ? '#0284c7' : borderCol}`,
                  padding: isMobile ? '14px' : '18px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  transition: 'border-color 0.18s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '9px',
                        backgroundColor: accentBg,
                        color: accentText,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {spec.icon}
                    </div>
                    <div>
                      <div style={{ fontSize: '0.94rem', fontWeight: 700, color: textPri }}>{spec.title}</div>
                      <div style={{ fontSize: '0.8rem', color: textMut, marginTop: '3px', lineHeight: 1.4 }}>
                        {spec.subtitle}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Transparency Checkerboard Preview Box */}
                <div
                  style={{
                    ...previewSurfaceStyle,
                    borderRadius: '10px',
                    border: `1px solid ${borderCol}`,
                    height: '116px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '12px',
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                >
                  {currentUrl ? (
                    <img
                      src={currentUrl}
                      alt={spec.title}
                      style={{
                        maxHeight: spec.variant === 'favicon' ? '64px' : '82px',
                        maxWidth: '100%',
                        objectFit: 'contain',
                        display: 'block',
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '6px',
                        color: spec.checkerboardHint === 'dark' ? '#cbd5e1' : '#475569',
                        fontSize: '0.78rem',
                        textAlign: 'center',
                      }}
                    >
                      <ImageIcon size={22} strokeWidth={1.5} />
                      <span>Belum diunggah (memakai fallback bawaan)</span>
                    </div>
                  )}
                </div>

                {/* Specs & Placement Pills */}
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: '9px',
                    backgroundColor: subCardBg,
                    border: `1px solid ${borderCol}`,
                    fontSize: '0.77rem',
                    color: textSec,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  <div>
                    <strong style={{ color: textPri }}>Dimensi:</strong> {spec.recommendedSize}
                  </div>
                  <div>
                    <strong style={{ color: textPri }}>Format:</strong> {spec.acceptedFormats}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '2px' }}>
                    {spec.placements.map((place) => (
                      <span
                        key={place}
                        style={{
                          fontSize: '0.71rem',
                          fontWeight: 600,
                          padding: '2px 8px',
                          borderRadius: '6px',
                          backgroundColor: isDark ? 'rgba(148, 163, 184, 0.12)' : '#e2e8f0',
                          color: isDark ? '#e2e8f0' : '#334155',
                        }}
                      >
                        {place}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Active URL Readout */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <label style={{ fontSize: '0.74rem', fontWeight: 600, color: textMut }}>
                    URL Aset Aktif (R2 / Storage)
                  </label>
                  <input
                    type="text"
                    readOnly={!canEdit}
                    value={currentUrl}
                    placeholder="/storage/platform/branding/..."
                    onChange={(e) => setFormValues((prev) => ({ ...prev, [spec.key]: e.target.value }))}
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      minHeight: '44px',
                      padding: '0 10px',
                      borderRadius: '8px',
                      border: `1px solid ${borderCol}`,
                      backgroundColor: subCardBg,
                      color: textPri,
                      fontSize: '0.78rem',
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                    }}
                  />
                </div>

                {/* Upload & Clear Actions */}
                {canEdit && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: 'auto' }}>
                    <input
                      ref={(el) => {
                        fileInputRefs.current[spec.variant] = el;
                      }}
                      type="file"
                      accept="image/png,image/webp,image/jpeg"
                      style={{ display: 'none' }}
                      onChange={(e) => handleUploadFile(spec, e.target.files?.[0] || null)}
                    />
                    <button
                      type="button"
                      disabled={isUploading || saving}
                      onClick={() => fileInputRefs.current[spec.variant]?.click()}
                      style={{
                        flex: 1,
                        minHeight: '44px',
                        padding: '0 14px',
                        borderRadius: '10px',
                        border: `1px solid ${accentText}`,
                        backgroundColor: accentBg,
                        color: accentText,
                        fontWeight: 700,
                        fontSize: '0.84rem',
                        cursor: isUploading || saving ? 'not-allowed' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '7px',
                      }}
                    >
                      {isUploading ? <Loader2 size={16} /> : <Upload size={16} />}
                      {isUploading ? 'Mengunggah...' : currentUrl ? 'Ganti Logo' : 'Unggah Logo'}
                    </button>

                    {currentUrl && (
                      <button
                        type="button"
                        disabled={isUploading || saving}
                        onClick={() => handleClearSlot(spec)}
                        style={{
                          minHeight: '44px',
                          padding: '0 12px',
                          borderRadius: '10px',
                          border: `1px solid ${isDark ? 'rgba(239, 68, 68, 0.35)' : '#fecaca'}`,
                          backgroundColor: isDark ? 'rgba(239, 68, 68, 0.12)' : '#fef2f2',
                          color: isDark ? '#fca5a5' : '#b91c1c',
                          fontWeight: 600,
                          fontSize: '0.82rem',
                          cursor: isUploading || saving ? 'not-allowed' : 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '5px',
                        }}
                      >
                        <Trash2 size={15} />
                        Hapus
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default PlatformBrandingConsole;
