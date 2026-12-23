import { CookiePreferences } from '../../../shared/monetization/CookiePreferences';
import { TransactionGuide } from '../../../shared/landing/TransactionGuide';
import React, { useState, useEffect, useRef } from 'react';
import { resolvePlatformIdentity, interpolatePlatformText, type PlatformFaqItem } from '../../../shared/platform/companyProfile';
import {
  Store as StoreIcon,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Package,
  Layers,
  Sparkles,
  ExternalLink,
  MessageCircle,
  LogIn,
  Scale,
  Zap,
  Utensils,
  Briefcase,
  FileCode,
  PawPrint,
  Leaf,
  Building2,
  Car,
  Palette,
  PackageCheck,
  Globe,
  ChevronDown,
  Check,
  CheckCheck,
  X,
  BadgeCheck,
  HelpCircle,
  Menu,
  Compass,
  Calendar
} from 'lucide-react';

import { PublicFeaturedShowcase } from '../../../shared/monetization/PublicFeaturedShowcase';
import { sanitizePublicRekberHref } from '../../../shared/platform/usePublicLandingData';
import { usePlatformBranding, resolveBrandingAssetSrc } from '../../../shared/branding/platformBranding';
import { getPlanFeaturesList, resolvePlanHighlight, resolvePlanPricing, type DynamicSubscriptionPlan } from '../../../shared/subscription/planHelpers';
import { PlanPriceDisplay } from '../../../shared/subscription/PlanPricingBadge';
import { scrollToStickyAnchor } from '../../../shared/navigation/scrollAnchor';

const CATALOG_TYPES_INFO = [
  {
    id: 'physical',
    name: 'Barang Fisik',
    tagline: 'Fesyen, Kerajinan, Aksesori, & Kebutuhan Harian',
    description: 'Formulir terstruktur khusus produk nyata dengan rincian merek, bahan/material, bobot pengiriman (gram), serta opsi varian ukuran/warna.',
    icon: Package,
    color: '#1d4ed8',
    bgColor: 'rgba(37, 99, 235, 0.1)',
    borderColor: 'rgba(37, 99, 235, 0.25)',
    examples: 'Pakaian, Sepatu, Tas, Perhiasan, Kerajinan Tangan'
  },
  {
    id: 'food',
    name: 'Kuliner & F&B',
    tagline: 'Restoran, Kafe, Bakery, Katering & Minuman',
    description: 'Buku menu digital interaktif dengan rincian masa simpan (expired date), temperatur penyimpanan, level varian/rasa, dan catatan pesan antar.',
    icon: Utensils,
    color: '#c2410c',
    bgColor: 'rgba(234, 88, 12, 0.1)',
    borderColor: 'rgba(234, 88, 12, 0.25)',
    examples: 'Kopi Artisan, Pastry, Makanan Siap Saji, Katering'
  },
  {
    id: 'service',
    name: 'Jasa & Layanan',
    tagline: 'Barbershop, Studio Foto, Salon, Konsultan & Reparasi',
    description: 'Etalase paket jasa profesional dengan kejelasan estimasi durasi pengerjaan, lokasi layanan (studio/onsite), dan booking langsung ke WhatsApp.',
    icon: Briefcase,
    color: '#6d28d9',
    bgColor: 'rgba(124, 58, 237, 0.1)',
    borderColor: 'rgba(124, 58, 237, 0.25)',
    examples: 'Grooming Pria, Sesi Foto Studio, Arsitektur, Kursus'
  },
  {
    id: 'digital',
    name: 'Produk Digital',
    tagline: 'Template Desain, Spreadsheet, E-Book & Software',
    description: 'Etalase aset digital dengan spesifikasi format berkas (.pdf, .fig, .xlsx), ukuran file, dan kejelasan lisensi komersial siap kirim.',
    icon: FileCode,
    color: '#0369a1',
    bgColor: 'rgba(2, 132, 199, 0.1)',
    borderColor: 'rgba(2, 132, 199, 0.25)',
    examples: 'UI Kit Figma, Spreadsheet Akuntansi, E-Book Panduan'
  },
  {
    id: 'fauna',
    name: 'Hewan & Peliharaan',
    tagline: 'Aquascape, Ikan Hias, Reptil, Burung & Pet Shop',
    description: 'Katalog spesifikasi hewan hidup dengan taksonomi latin ilmiah, daerah asal persebaran, karakter jinak, dan garansi hidup.',
    icon: PawPrint,
    color: '#047857',
    bgColor: 'rgba(5, 150, 105, 0.1)',
    borderColor: 'rgba(5, 150, 105, 0.25)',
    examples: 'Reptil Eksotis, Nano Aquascape, Ikan Hias, Mamalia Kecil'
  },
  {
    id: 'plant',
    name: 'Tanaman & Florist',
    tagline: 'Tanaman Hias, Aroid, Sukulen, Florist & Perkebunan',
    description: 'Etalase botani dengan panduan kebutuhan cahaya matahari, frekuensi penyiraman berkala, dan nama latin ilmiah tanaman.',
    icon: Leaf,
    color: '#166534',
    bgColor: 'rgba(22, 163, 74, 0.1)',
    borderColor: 'rgba(22, 163, 74, 0.25)',
    examples: 'Monstera Variegata, Sansevieria, Philodendron, Sukulen'
  },
  {
    id: 'property',
    name: 'Listing Properti',
    tagline: 'Rumah Tinggal, Ruko, Tanah Kavling, Villa & Sewa',
    description: 'Katalog properti dengan status transaksi (Jual / Sewa), legalitas sertifikat resmi (SHM/HGB), serta luas tanah & bangunan terverifikasi.',
    icon: Building2,
    color: '#0f766e',
    bgColor: 'rgba(13, 148, 136, 0.1)',
    borderColor: 'rgba(13, 148, 136, 0.25)',
    examples: 'Rumah Cluster, Ruko Komersial, Tanah Kavling, Paviliun'
  },
  {
    id: 'automotive',
    name: 'Otomotif & Kendaraan',
    tagline: 'Mobil, Motor, EV, Niaga, Jual-Beli & Rental Unit',
    description: 'Listing otomotif fleksibel dengan atribut opsional: tahun, kilometer, transmisi, bahan bakar, status STNK/BPKB, hingga skema sewa per hari.',
    icon: Car,
    color: '#1d4ed8',
    bgColor: 'rgba(37, 99, 235, 0.1)',
    borderColor: 'rgba(37, 99, 235, 0.25)',
    examples: 'Mobil Bekas, Motor Baru, Kendaraan Listrik (EV), Rental Mobil'
  }
];

const LANDING_FAQS = [
  {
    q: 'Apakah saya perlu menyewa hosting atau membeli domain terpisah?',
    a: 'Tidak perlu sama sekali! Catavor adalah platform SaaS lengkap. Begitu Anda mendaftar, link katalog Anda langsung aktif seketika (contoh: catavor.com/nama-usaha) di atas infrastruktur cloud kami yang cepat dan aman tanpa biaya server tambahan.'
  },
  {
    q: 'Bagaimana alur pelanggan memesan produk di katalog saya?',
    a: 'Pelanggan cukup membuka link katalog Anda di ponsel atau komputer, memilih produk yang disukai, lalu menekan tombol "Pesan via WhatsApp". Sistem kami secara otomatis membuat draf pesan WhatsApp yang terstruktur rapi per kategori produk (berisi nama produk, harga, varian, dan catatan) sehingga penjual bisa langsung memproses pesanan dengan cepat.'
  },
  {
    q: 'Apa itu fitur Rekber Syariah di platform Catavor?',
    a: 'Rekber Syariah adalah fasilitas Rekening Bersama berprinsip Syariah untuk menjembatani transaksi yang aman, adil, dan transparan antara pembeli dan penjual. Dana pembeli diamankan terlebih dahulu hingga produk atau layanan diterima dengan baik tanpa ada unsur riba maupun manipulasi.'
  },
  {
    q: 'Apakah ada potongan komisi atau biaya transaksi per penjualan?',
    a: '0% Komisi! Catavor tidak memotong sepeser pun dari nominal penjualan Anda. Seluruh pembayaran dari pembeli dan data pelanggan 100% menjadi milik Anda seutuhnya.'
  },
  {
    q: 'Apa keunggulan 8 format katalog di Catavor dibanding biolink biasa?',
    a: 'Biolink biasa hanya berupa daftar link teks statis. Catavor menyediakan formulir atribut khusus sesuai industrinya: bobot & bahan untuk barang fisik, masa simpan & suhu untuk kuliner, jam layanan & jangkauan untuk jasa, spesifikasi file & lisensi untuk produk digital, taksonomi latin untuk hewan & tanaman hias, legalitas sertifikat & luas tanah/bangunan untuk properti, serta spesifikasi kendaraan, surat, dan skema jual/sewa untuk otomotif.'
  },
  {
    q: 'Apakah saya bisa mengubah foto, harga, atau menambah produk kapan saja?',
    a: 'Tentu! Anda memiliki akses penuh ke Dashboard Admin. Anda dapat menambah item baru, mengedit harga promo, mengganti foto produk (dengan kompresi WebP otomatis), hingga mengatur jam operasional toko langsung dari ponsel maupun laptop dalam hitungan detik.'
  }
];

export interface TabletPublicLandingProps {
  onSelectStore?: (slug: string) => void;
  onOpenLogin: () => void;
  onOpenDashboard?: () => void;
  dashboardLabel?: string;
  onRegister?: () => void;
  onSelectPlan?: (plan: 'free' | 'pro_starter' | 'pro_business', billing: 'monthly' | 'annual') => void;
  currentUser: any;
  subscriptionPlans?: Array<{
    code?: string;
    price_monthly?: number;
    max_items?: number;
    max_images_per_item?: number;
  }>;
  rekberEnabled?: boolean;
  // Identitas mitra escrow dari setelan platform. Desktop dan mobile merender
  // logo mitra yang diunggah admin; tablet sebelumnya memakai ikon generik,
  // sehingga landing tablet tidak menampilkan mitra resmi yang sama.
  rekberLogoUrl?: string;
  rekberPartnerName?: string;
  rekberWebsiteUrl?: string;
  rekberWaNumber?: string;
  platformSettings?: Record<string, any>;
  faqs?: PlatformFaqItem[];
}

export const TabletPublicLanding: React.FC<TabletPublicLandingProps> = ({
  onOpenLogin,
  onOpenDashboard,
  dashboardLabel,
  onRegister,
  onSelectPlan,
  currentUser,
  subscriptionPlans = [],
  rekberEnabled = true,
  rekberLogoUrl,
  rekberPartnerName,
  rekberWebsiteUrl,
  rekberWaNumber,
  platformSettings,
  faqs
}) => {
  const platformBranding = usePlatformBranding({
    syncHead: true,
    preloadUsage: 'landing_tablet',
    initialSettings: platformSettings || null,
  });
  const identity = resolvePlatformIdentity(platformSettings || {});
  const dynamicLightLogo = resolveBrandingAssetSrc(platformBranding, 'light');
  const dynamicLandingTabletLogo = resolveBrandingAssetSrc(platformBranding, 'landing_tablet');
  const effectivePartnerName = (rekberPartnerName || 'Rekber Syariah').trim();
  const effectiveRekberUrl = sanitizePublicRekberHref(rekberWebsiteUrl);
  const effectiveRekberDomain = (() => {
    try {
      return new URL(effectiveRekberUrl).hostname || 'rekbersyariah.com';
    } catch {
      return 'rekbersyariah.com';
    }
  })();
  const effectiveRekberWA = ((rekberWaNumber || '62811220227').trim().replace(/\D/g, '') || '62811220227');
  const [selectedCatalogFormat, setSelectedCatalogFormat] = useState<string>('physical');
  const [selectedPlanTab, setSelectedPlanTab] = useState<'free' | 'pro_starter' | 'pro_business'>('pro_starter');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [showFloatingMenu, setShowFloatingMenu] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('catalog-types');
  const pillRailRef = useRef<HTMLDivElement>(null);
  const stickyContainerRef = useRef<HTMLDivElement>(null);
  const isManualScrollRef = useRef<boolean>(false);
  const manualScrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Exact 6 Canonical Sections matching Desktop and Mobile
  const SECTION_NAV_ITEMS = [
    {
      id: 'catalog-types',
      label: 'Tipe Katalog',
      shortLabel: 'Tipe',
      icon: Layers,
      badge: '8 Format',
      subtitle: 'Format Usaha'
    },
    {
      id: 'features-section',
      label: 'Keunggulan',
      shortLabel: 'Keunggulan',
      icon: Sparkles,
      badge: 'Fitur',
      subtitle: '0% Komisi'
    },
    {
      id: 'steps-section',
      label: 'Cara Kerja',
      shortLabel: 'Cara Kerja',
      icon: Compass,
      badge: '3 Langkah',
      subtitle: 'Alur Mudah'
    },
    ...(rekberEnabled ? [{
      id: 'escrow-partner',
      label: 'Transaksi Aman',
      shortLabel: 'Rekber',
      icon: ShieldCheck,
      badge: 'Escrow',
      subtitle: 'Bebas Riba'
    }] : []),
    {
      id: 'pricing-section',
      label: 'Paket & Harga',
      shortLabel: 'Paket',
      icon: Scale,
      badge: 'Biaya',
      subtitle: 'Gratis & Pro'
    },
    {
      id: 'faq-section',
      label: 'FAQ',
      shortLabel: 'Bantuan',
      icon: HelpCircle,
      badge: 'FAQ',
      subtitle: 'Pusat Bantuan'
    }
  ];

  /* ---------------------------------------------------------------------
     TABLET VIEWPORT TIER SYSTEM
     Dipetakan ke lebar CSS perangkat tablet yang beredar saat ini:
       compact  : < 768px   -> tablet mini portrait (iPad mini 744, Android 600-767)
       regular  : 768-899   -> tablet portrait standar (iPad 768, iPad Air 810/820, iPad Pro 11 834)
       expanded : 900-1119  -> tablet besar portrait / landscape kecil (Surface Go 912, iPad Pro 12.9 1024)
       wide     : >= 1120   -> tablet landscape lebar (iPad Air 13 1180/1194, Surface Pro 1280/1366)
     --------------------------------------------------------------------- */
  type TabletTier = 'compact' | 'regular' | 'expanded' | 'wide';
  const resolveTier = (w: number): TabletTier => {
    if (w < 768) return 'compact';
    if (w < 900) return 'regular';
    if (w < 1120) return 'expanded';
    return 'wide';
  };

  const [viewportWidth, setViewportWidth] = useState<number>(() => {
    if (typeof window === 'undefined') return 1024;
    return window.innerWidth;
  });

  useEffect(() => {
    const handleResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  const tier = resolveTier(viewportWidth);
  // isMiniTablet dipertahankan sebagai alias "layout paling sempit" (compact)
  // agar seluruh pemakaian lama tetap konsisten, sementara tier baru dipakai
  // untuk keputusan grid/tipografi yang butuh pembedaan lebih rinci.
  const isMiniTablet = tier === 'compact';
  const isCompact = tier === 'compact';
  const isRegular = tier === 'regular';
  const isExpanded = tier === 'expanded';
  const isWide = tier === 'wide';
  const isExpandedPlus = isExpanded || isWide;
  // Layar sempit (di bawah tablet): CTA & pricing ditumpuk.
  // Tablet mini 744px sudah cukup lebar untuk CTA sejajar + grid harga 2 kolom.
  const isNarrow = viewportWidth < 640;
  const useTabbedPricing = isNarrow;
  // Ritme spasi vertikal antar section mengikuti tinggi layar efektif
  const sectionGap = isCompact ? '2.25rem' : isRegular ? '2.5rem' : '2.75rem';
  const sectionPadX = isCompact ? '1.25rem' : isRegular ? '1.5rem' : '1.75rem';

  // Cleanup scroll timeout on unmount
  useEffect(() => {
    return () => {
      if (manualScrollTimeoutRef.current) {
        clearTimeout(manualScrollTimeoutRef.current);
      }
    };
  }, []);

  // Real-time Scrollspy Tracking for Sticky Section Navigation with Lock during Smooth Scroll
  useEffect(() => {
    const handleScroll = () => {
      if (isManualScrollRef.current) return;
      const currentScroll = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
      const headerOffset = stickyContainerRef.current ? stickyContainerRef.current.offsetHeight : 135;
      const scrollPos = currentScroll + headerOffset + 60;
      const sectionIds = rekberEnabled
        ? ['catalog-types', 'features-section', 'steps-section', 'escrow-partner', 'pricing-section', 'faq-section']
        : ['catalog-types', 'features-section', 'steps-section', 'pricing-section', 'faq-section'];

      for (let i = sectionIds.length - 1; i >= 0; i--) {
        const el = document.getElementById(sectionIds[i]);
        if (el) {
          const top = el.getBoundingClientRect().top + currentScroll;
          if (scrollPos >= top) {
            setActiveSection(sectionIds[i]);
            break;
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [rekberEnabled]);

  // Auto-scroll active pill into view smoothly without clipping edges
  useEffect(() => {
    if (pillRailRef.current && showFloatingMenu) {
      const container = pillRailRef.current;
      const activeEl = container.querySelector('[data-active="true"]') as HTMLElement;
      if (activeEl) {
        if (activeSection === 'catalog-types') {
          container.scrollTo({ left: 0, behavior: 'smooth' });
        } else {
          const elLeft = activeEl.offsetLeft;
          const elWidth = activeEl.offsetWidth;
          const containerWidth = container.clientWidth;
          const targetScroll = Math.max(0, elLeft - (containerWidth / 2) + (elWidth / 2));
          container.scrollTo({ left: targetScroll, behavior: 'smooth' });
        }
      }
    }
  }, [activeSection, showFloatingMenu]);

  useEffect(() => {
    if (!showFloatingMenu) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowFloatingMenu(false);
      }
    };
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (!isMiniTablet) return;
      const targetNode = e.target as Node | null;
      if (targetNode && stickyContainerRef.current && !stickyContainerRef.current.contains(targetNode)) {
        setShowFloatingMenu(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [showFloatingMenu, isMiniTablet]);

  const handleScrollTo = (e: React.MouseEvent, sectionId: string) => {
    e.preventDefault();
    const target = document.getElementById(sectionId);
    if (target) {
      // 1. Immediately highlight target tab for immediate fluid feedback
      setActiveSection(sectionId);
      if (isMiniTablet) {
        setShowFloatingMenu(false);
      }

      // 2. Lock scrollspy during smooth scroll to prevent intermediate tab flickering
      isManualScrollRef.current = true;
      if (manualScrollTimeoutRef.current) {
        clearTimeout(manualScrollTimeoutRef.current);
      }
      manualScrollTimeoutRef.current = setTimeout(() => {
        isManualScrollRef.current = false;
      }, 750);

      // 3. Measure header height after active badge layout update on next frame, then scroll cleanly
      requestAnimationFrame(() => {
        scrollToStickyAnchor({
          sectionId,
          headerSelectorOrEl: stickyContainerRef.current,
          breathingGapPx: 20,
          updateHash: true,
        });
      });
    }
  };

  const activeFormatData = CATALOG_TYPES_INFO.find(cat => cat.id === selectedCatalogFormat) || CATALOG_TYPES_INFO[0];
  const FormatIcon = activeFormatData.icon;

  return (
    <div
      className="portal-container"
      style={{
        minHeight: '100vh',
        overflowX: 'clip',
        backgroundColor: '#f8fafc',
        backgroundImage: 'radial-gradient(at top center, #eff6ff 0%, #f8fafc 55%), radial-gradient(at bottom right, #f1f5f9 0%, transparent 600px)',
        color: '#0f172a',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: "'Plus Jakarta Sans', 'Plus Jakarta Sans Fallback', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
      }}>
      {/* 1. TABLET UNIFIED STICKY TOP CONTAINER (Header + Floating Sub-Nav Always Floating Together) */}
      <div
        ref={stickyContainerRef}
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          width: '100%',
          backgroundColor: 'transparent'
        }}>
        {/* Header */}
        <header style={{
          height: isCompact ? '64px' : '72px',
          padding: isCompact ? '0 1.25rem' : isRegular ? '0 1.5rem' : '0 1.75rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: 'rgba(255, 255, 255, 0.92)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          borderBottom: '1px solid #e2e8f0',
          boxShadow: !showFloatingMenu ? '0 1px 3px 0 rgba(15, 23, 42, 0.04)' : 'none'
        }}>
        {/* Brand */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.65rem',
            cursor: 'pointer',
            minHeight: isMiniTablet ? '34px' : '38px',
          }}
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          {dynamicLandingTabletLogo ? (
            <img
              src={dynamicLandingTabletLogo}
              alt={identity.brandName}
              width={isMiniTablet ? 160 : 195}
              height={isMiniTablet ? 34 : 38}
              decoding="async"
              style={{
                height: isMiniTablet ? '34px' : '38px',
                width: 'auto',
                maxWidth: isMiniTablet ? '160px' : '195px',
                objectFit: 'contain',
                display: 'block',
              }}
            />
          ) : (
            <div>
              <div style={{ fontSize: isMiniTablet ? '1.25rem' : '1.35rem', fontWeight: 900, letterSpacing: '-0.02em', color: '#0f172a' }}>
                {identity.brandName}
              </div>
              {!isMiniTablet && (
                <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>
                  Platform Katalog Digital &amp; Biolink Usaha
                </div>
              )}
            </div>
          )}
        </div>

        {/* Action Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <button
            id="tablet-toggle-floating-nav"
            type="button"
            aria-expanded={showFloatingMenu}
            aria-label={showFloatingMenu ? 'Tutup navigasi' : 'Buka navigasi'}
            onClick={() => setShowFloatingMenu(!showFloatingMenu)}
            style={{
              width: '44px',
              height: '44px',
              flexShrink: 0,
              borderRadius: '0.65rem',
              border: showFloatingMenu ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
              backgroundColor: showFloatingMenu ? '#eff6ff' : '#ffffff',
              color: showFloatingMenu ? '#2563eb' : '#475569',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.15s ease',
              boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)'
            }}
            title={showFloatingMenu ? 'Tutup Navigasi' : 'Buka Navigasi'}
          >
            {showFloatingMenu ? <X size={18} /> : <Menu size={18} />}
          </button>

          {currentUser ? (
            <button
              type="button"
              onClick={() => {
                if (onOpenDashboard) {
                  onOpenDashboard();
                } else {
                  window.location.href = '/admin?view=tablet';
                }
              }}
              style={{
                minHeight: '44px',
                padding: '0 1.25rem',
                borderRadius: '0.65rem',
                backgroundColor: '#1d4ed8',
                backgroundImage: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                color: '#ffffff',
                fontSize: '0.86rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                border: 'none',
                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)'
              }}
            >
              <StoreIcon size={15} />
              <span>{dashboardLabel || 'Dashboard Toko'}</span>
            </button>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <button
                type="button"
                onClick={onOpenLogin}
                style={{
                  minHeight: '44px',
                  padding: '0 0.95rem',
                  borderRadius: '0.65rem',
                  backgroundColor: '#ffffff',
                  color: '#334155',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)'
                }}
              >
                <LogIn size={15} />
                <span>Masuk</span>
              </button>
              <button
                type="button"
                onClick={onRegister || onOpenLogin}
                style={{
                  minHeight: '44px',
                  padding: '0 1.15rem',
                  borderRadius: '0.65rem',
                  backgroundColor: '#1d4ed8',
                  backgroundImage: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                  color: '#ffffff',
                  border: 'none',
                  fontSize: '0.84rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  boxShadow: '0 4px 14px rgba(37, 99, 235, 0.25)'
                }}
              >
                <span>Buat Katalog</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* 2. FLOATING SUB-NAVIGATION BAR (Sticky Together with Header inside Unified Container) */}
      {showFloatingMenu && (
        <nav
          aria-label="Navigasi Seksi Halaman"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.96)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            borderBottom: '1px solid #e2e8f0',
            boxShadow: '0 4px 20px rgba(15, 23, 42, 0.05)',
            padding: isCompact ? '0.65rem 1.25rem' : isRegular ? '0.7rem 1.5rem' : '0.8rem 2.25rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: isExpandedPlus ? 'space-between' : 'flex-start',
            gap: '0.85rem',
            boxSizing: 'border-box',
            width: '100%',
            transition: 'all 0.2s ease'
          }}
        >
          {/* On Tablet Lebar: Contextual Status Information */}
          {isExpandedPlus && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexShrink: 0 }}>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.3rem 0.75rem',
                borderRadius: '999px',
                backgroundColor: '#eff6ff',
                color: '#1d4ed8',
                fontSize: '0.78rem',
                fontWeight: 800,
                border: '1px solid #bfdbfe'
              }}>
                <Compass size={14} />
                <span>JELAJAHI</span>
              </div>
              <div style={{ fontSize: '0.84rem', color: '#64748b' }}>
                Melihat:{' '}
                <strong style={{ color: '#0f172a', transition: 'color 0.25s ease' }}>
                  {SECTION_NAV_ITEMS.find(s => s.id === activeSection)?.label || 'Tipe Katalog'}
                </strong>
                <span style={{ margin: '0 0.4rem', opacity: 0.5 }}>•</span>
                <span style={{ color: '#2563eb', fontWeight: 700, transition: 'color 0.25s ease' }}>
                  {SECTION_NAV_ITEMS.find(s => s.id === activeSection)?.subtitle || 'Platform'}
                </span>
              </div>
            </div>
          )}

          {/* Wrapped Nav Pill Container — semua item tetap terlihat rapi tanpa terpotong tepi kanan */}
          <div
            ref={pillRailRef}
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
              padding: '0.2rem 0',
              flex: 1,
              minWidth: 0
            }}
          >
            {SECTION_NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              const Icon = item.icon;
              return (
                <a
                  key={item.id}
                  id={`tablet-nav-pill-${item.id}`}
                  href={`#${item.id}`}
                  data-active={isActive ? 'true' : 'false'}
                  onClick={(e) => handleScrollTo(e, item.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    minHeight: isMiniTablet ? '44px' : '48px',
                    padding: isCompact ? '0.5rem 0.95rem' : '0.6rem 1.35rem',
                    borderRadius: '999px',
                    backgroundColor: isActive ? '#2563eb' : '#ffffff',
                    color: isActive ? '#ffffff' : '#334155',
                    border: isActive ? '1.5px solid #2563eb' : '1px solid #e2e8f0',
                    textDecoration: 'none',
                    fontSize: isMiniTablet ? '0.8rem' : '0.9rem',
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    cursor: 'pointer',
                    transition: 'all 0.28s cubic-bezier(0.4, 0, 0.2, 1)',
                    boxShadow: isActive ? '0 3px 12px rgba(37, 99, 235, 0.25)' : '0 1px 2px rgba(15, 23, 42, 0.03)',
                    transform: isActive ? 'translateY(-1px)' : 'none',
                    flexShrink: 0
                  }}
                >
                  <Icon
                    size={isMiniTablet ? 16 : 19}
                    color={isActive ? '#ffffff' : '#2563eb'}
                    style={{ transition: 'color 0.25s ease' }}
                  />
                  <span style={{ transition: 'color 0.25s ease' }}>{item.label}</span>
                  <span style={{
                    fontSize: isMiniTablet ? '0.65rem' : '0.72rem',
                    borderRadius: '999px',
                    backgroundColor: isActive ? 'rgba(255, 255, 255, 0.25)' : 'transparent',
                    color: '#ffffff',
                    fontWeight: 800,
                    letterSpacing: '0.02em',
                    maxWidth: isActive ? '90px' : '0px',
                    padding: isActive ? '0.15rem 0.55rem' : '0',
                    marginLeft: isActive ? '0.3rem' : '0',
                    opacity: isActive ? 1 : 0,
                    transform: isActive ? 'scale(1)' : 'scale(0.8)',
                    overflow: 'hidden',
                    whiteSpace: 'nowrap',
                    display: 'inline-flex',
                    alignItems: 'center',
                    transition: 'all 0.28s cubic-bezier(0.4, 0, 0.2, 1)',
                    pointerEvents: 'none'
                  }}>
                    {item.badge}
                  </span>
                </a>
              );
            })}
          </div>
        </nav>
      )}
      </div>

      {/* 3. HERO SECTION (Aligned with Desktop & Mobile) */}
      <section style={{
        padding: isCompact ? '1.75rem 1.25rem 1.5rem 1.25rem' : isRegular ? '2.25rem 1.5rem 1.85rem 1.5rem' : '2.5rem 1.75rem 2rem 1.75rem',
        maxWidth: 'var(--tablet-container-max, 960px)',
        margin: '0 auto',
        width: '100%',
        boxSizing: 'border-box',
        textAlign: 'center'
      }}>
        {/* Pill Badge */}
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: isMiniTablet ? '0.35rem 0.95rem' : '0.4rem 1.05rem',
          borderRadius: '999px',
          backgroundColor: '#eff6ff',
          color: '#1d4ed8',
          fontSize: isMiniTablet ? '0.76rem' : '0.84rem',
          fontWeight: 800,
          marginBottom: '1rem',
          border: '1px solid #bfdbfe'
        }}>
          <Sparkles size={isMiniTablet ? 14 : 16} />
          <span>Platform Katalog Digital &amp; Biolink Usaha Mandiri</span>
        </div>

        {/* Main Title */}
        <h1 style={{
          fontSize: isCompact ? '1.95rem' : isRegular ? '2.3rem' : isExpanded ? '2.5rem' : 'clamp(2.6rem, 2.4vw, 2.9rem)',
          fontWeight: 900,
          lineHeight: 1.18,
          letterSpacing: '-0.03em',
          color: '#0f172a',
          margin: '0 0 1rem 0',
          textWrap: 'balance'
        }}>
          Katalog Produk Interaktif untuk{' '}
          <span style={{ color: '#2563eb' }}>Segala Jenis Usaha</span>
        </h1>

        {/* Subtitle */}
        <p style={{
          fontSize: isCompact ? '0.92rem' : isRegular ? '0.95rem' : '0.98rem',
          color: '#475569',
          lineHeight: 1.6,
          maxWidth: isCompact ? '560px' : isRegular ? '640px' : '720px',
          margin: '0 auto 1.5rem auto'
        }}>
          Gantikan buku menu fisik dan daftar harga manual. Hadirkan website katalog modern responsif yang terhubung langsung ke WhatsApp tanpa potongan komisi.
        </p>

        {/* Value Pills Grid */}
        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: '0.55rem',
          marginBottom: '1.5rem'
        }}>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: isMiniTablet ? '0.38rem 0.82rem' : '0.45rem 0.95rem',
            borderRadius: '999px',
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            fontSize: isMiniTablet ? '0.78rem' : '0.84rem',
            fontWeight: 700,
            color: '#334155',
            boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)'
          }}>
            <Zap size={15} color="#2563eb" /> Siap dalam 60 Detik
          </span>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: isMiniTablet ? '0.38rem 0.82rem' : '0.45rem 0.95rem',
            borderRadius: '999px',
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            fontSize: isMiniTablet ? '0.78rem' : '0.84rem',
            fontWeight: 700,
            color: '#334155',
            boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)'
          }}>
            <Layers size={15} color="#2563eb" /> 8 Format Spesifik Usaha
          </span>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: isMiniTablet ? '0.38rem 0.82rem' : '0.45rem 0.95rem',
            borderRadius: '999px',
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            fontSize: isMiniTablet ? '0.78rem' : '0.84rem',
            fontWeight: 700,
            color: '#334155',
            boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)'
          }}>
            <MessageCircle size={15} color="#16a34a" /> Direct WhatsApp Order
          </span>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: isMiniTablet ? '0.38rem 0.82rem' : '0.45rem 0.95rem',
            borderRadius: '999px',
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            fontSize: isMiniTablet ? '0.78rem' : '0.84rem',
            fontWeight: 700,
            color: '#334155',
            boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)'
          }}>
            <ShieldCheck size={15} color="#2563eb" /> Proteksi Rekber Syariah
          </span>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: isMiniTablet ? '0.38rem 0.82rem' : '0.45rem 0.95rem',
            borderRadius: '999px',
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            fontSize: isMiniTablet ? '0.78rem' : '0.84rem',
            fontWeight: 700,
            color: '#334155',
            boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)'
          }}>
            <Scale size={15} color="#2563eb" /> 0% Komisi Penjualan
          </span>
        </div>

        {/* CTA Buttons */}
        <div style={{
          display: 'flex',
          flexDirection: isNarrow ? 'column' : 'row',
          alignItems: 'center',
          justifyContent: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginBottom: '1.5rem'
        }}>
          <button
            type="button"
            onClick={onRegister || onOpenLogin}
            style={{
              minHeight: '44px',
              padding: isMiniTablet ? '0 1.65rem' : '0 1.85rem',
              borderRadius: '0.75rem',
              backgroundColor: '#1d4ed8',
              backgroundImage: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
              color: '#ffffff',
              border: 'none',
              fontSize: '0.92rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.55rem',
              boxShadow: '0 4px 14px rgba(37, 99, 235, 0.3)',
              width: isNarrow ? '100%' : 'auto'
            }}
          >
            <span>Mulai Buat Katalog — Gratis</span>
            <ArrowRight size={16} />
          </button>
          <a
            href="#catalog-types"
            onClick={(e) => handleScrollTo(e, 'catalog-types')}
            style={{
              minHeight: '44px',
              padding: isMiniTablet ? '0 1.35rem' : '0 1.65rem',
              borderRadius: '0.75rem',
              backgroundColor: '#ffffff',
              color: '#0f172a',
              border: '1px solid #cbd5e1',
              fontSize: '0.9rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              textDecoration: 'none',
              boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
              width: isNarrow ? '100%' : 'auto'
            }}
          >
            <span>Lihat 8 Tipe Katalog</span>
          </a>
        </div>

        {/* Target Audience Note */}
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.65rem',
          padding: '0.45rem 1.15rem',
          borderRadius: '999px',
          backgroundColor: '#ffffff',
          border: '1px solid #e2e8f0',
          fontSize: '0.82rem',
          color: '#64748b',
          boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)'
        }}>
          <CheckCircle2 size={16} color="#16a34a" />
          <span>
            Didesain khusus untuk <strong>UMKM, pedagang, kreator &amp; pengelola usaha</strong> di Indonesia
          </span>
        </div>
      </section>

      {/* =========================================================================
          SECTION 1: 8 SPESIALISASI FORMAT KATALOG (#catalog-types)
          ========================================================================= */}
      <section id="catalog-types" style={{
        maxWidth: 'var(--tablet-container-max, 960px)',
        margin: `0 auto ${sectionGap} auto`,
        padding: `0 ${sectionPadX}`,
        width: '100%',
        boxSizing: 'border-box',
        scrollMarginTop: '135px'
      }}>
        <div style={{ textAlign: 'center', marginBottom: isMiniTablet ? '1.25rem' : '1.75rem' }}>
          <div style={{ fontSize: isMiniTablet ? '0.74rem' : '0.82rem', fontWeight: 800, color: '#2563eb', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Spesialisasi Format
          </div>
          <h2 style={{ fontSize: isMiniTablet ? '1.65rem' : '2.1rem', fontWeight: 900, color: '#0f172a', margin: '0.25rem 0 0.45rem 0', letterSpacing: '-0.02em' }}>
            8 Tipe Katalog untuk Berbagai Bidang Usaha
          </h2>
          <p style={{ color: '#64748b', fontSize: isMiniTablet ? '0.86rem' : '0.94rem', maxWidth: '720px', margin: '0 auto', lineHeight: 1.6 }}>
            Bukan sekadar tautan teks biasa. Setiap tipe katalog memiliki struktur formulir dan atribut khusus yang relevan dengan karakteristik produk atau layanan Anda.
          </p>
        </div>

        {/* Unified Tablet Interactive Pill Selector */}
        <div style={{
          display: 'flex',
          gap: '0.5rem',
          overflowX: viewportWidth < 600 ? 'auto' : 'visible',
          flexWrap: viewportWidth < 600 ? 'nowrap' : 'wrap',
          justifyContent: viewportWidth < 600 ? 'flex-start' : 'center',
          scrollbarWidth: 'none',
          paddingBottom: viewportWidth < 600 ? '0.5rem' : '0',
          marginBottom: '1rem',
          WebkitOverflowScrolling: 'touch'
        }}>
          {CATALOG_TYPES_INFO.map(cat => {
            const isSelected = selectedCatalogFormat === cat.id;
            const Icon = cat.icon;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCatalogFormat(cat.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  minHeight: '44px',
                  padding: isCompact ? '0.5rem 0.95rem' : '0.55rem 1.1rem',
                  borderRadius: '0.65rem',
                  border: isSelected ? '1.5px solid #2563eb' : '1px solid #e2e8f0',
                  backgroundColor: isSelected ? '#2563eb' : '#ffffff',
                  color: isSelected ? '#ffffff' : '#0f172a',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  boxShadow: isSelected ? '0 2px 8px rgba(37, 99, 235, 0.25)' : '0 1px 2px rgba(15, 23, 42, 0.03)',
                  transition: 'all 0.15s ease'
                }}
              >
                <Icon size={15} color={isSelected ? '#ffffff' : cat.color} />
                <span>{cat.name}</span>
              </button>
            );
          })}
        </div>

        {/* Active Focused Card - Responsive Split on Wide Tablet */}
        {isMiniTablet ? (
          /* Mini Tablet (768px): Single-Column Snug Card */
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '1.15rem',
            border: '1px solid #e2e8f0',
            padding: '1.35rem 1.25rem',
            boxShadow: '0 4px 16px rgba(15, 23, 42, 0.05)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '0.75rem',
                  backgroundColor: activeFormatData.bgColor,
                  border: `1px solid ${activeFormatData.borderColor}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: activeFormatData.color
                }}>
                  <FormatIcon size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                    {activeFormatData.name}
                  </h3>
                  <div style={{ fontSize: '0.78rem', color: activeFormatData.color, fontWeight: 700 }}>
                    {activeFormatData.tagline}
                  </div>
                </div>
              </div>
              <span style={{
                fontSize: '0.7rem',
                fontWeight: 800,
                color: activeFormatData.color,
                backgroundColor: activeFormatData.bgColor,
                border: `1px solid ${activeFormatData.borderColor}`,
                padding: '0.2rem 0.65rem',
                borderRadius: '999px'
              }}>
                Tipe Katalog
              </span>
            </div>

            <div style={{
              backgroundColor: '#f8fafc',
              borderRadius: '0.75rem',
              padding: '1rem',
              border: '1px solid #e2e8f0',
              marginBottom: '0.85rem'
            }}>
              <p style={{ fontSize: '0.86rem', color: '#475569', lineHeight: 1.6, margin: 0 }}>
                {activeFormatData.description}
              </p>
            </div>

            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
              <strong style={{ color: '#0f172a' }}>Contoh Penggunaan:</strong> {activeFormatData.examples}
            </div>
          </div>
        ) : (
          /* Wide Tablet (>=880px): Balanced 2-Column Split Showcase Card */
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '1.15rem',
            border: '1px solid #e2e8f0',
            padding: '1.5rem 1.65rem',
            boxShadow: '0 4px 16px rgba(15, 23, 42, 0.05)',
            display: 'grid',
            gridTemplateColumns: isRegular ? '300px 1fr' : '360px 1fr',
            gap: '1.5rem',
            alignItems: 'center'
          }}>
            {/* Left Column: Identity & Examples */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{
                  width: '46px',
                  height: '46px',
                  borderRadius: '0.75rem',
                  backgroundColor: activeFormatData.bgColor,
                  border: `1px solid ${activeFormatData.borderColor}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: activeFormatData.color,
                  flexShrink: 0
                }}>
                  <FormatIcon size={22} />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                      {activeFormatData.name}
                    </h3>
                    <span style={{
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      color: activeFormatData.color,
                      backgroundColor: activeFormatData.bgColor,
                      border: `1px solid ${activeFormatData.borderColor}`,
                      padding: '0.15rem 0.55rem',
                      borderRadius: '999px'
                    }}>
                      Tipe Katalog
                    </span>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: activeFormatData.color, fontWeight: 700, marginTop: '0.15rem' }}>
                    {activeFormatData.tagline}
                  </div>
                </div>
              </div>

              <div style={{
                backgroundColor: '#f8fafc',
                borderRadius: '0.75rem',
                padding: '0.75rem 0.95rem',
                border: '1px solid #e2e8f0',
                fontSize: '0.8rem',
                color: '#64748b'
              }}>
                <strong style={{ color: '#0f172a', display: 'block', marginBottom: '0.2rem' }}>
                  Contoh Penggunaan:
                </strong>
                <span>{activeFormatData.examples}</span>
              </div>
            </div>

            {/* Right Column: Structured Overview Panel */}
            <div style={{
              backgroundColor: '#f8fafc',
              borderRadius: '0.85rem',
              padding: '1.15rem 1.25rem',
              border: '1px solid #e2e8f0',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem'
            }}>
              <p style={{ fontSize: '0.88rem', color: '#475569', lineHeight: 1.6, margin: 0 }}>
                {activeFormatData.description}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', borderTop: '1px solid #e2e8f0', paddingTop: '0.65rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', color: '#334155' }}>
                  <CheckCircle2 size={15} color="#16a34a" />
                  <span>Formulir atribut industri spesifik</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', color: '#334155' }}>
                  <MessageCircle size={15} color="#16a34a" />
                  <span>Draf pesan WhatsApp terstruktur</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* =========================================================================
          SECTION 2: KEUNGGULAN UTAMA (#features-section)
          ========================================================================= */}
      <section id="features-section" style={{
        maxWidth: 'var(--tablet-container-max, 960px)',
        margin: `0 auto ${sectionGap} auto`,
        padding: `0 ${sectionPadX}`,
        width: '100%',
        boxSizing: 'border-box',
        scrollMarginTop: '135px'
      }}>
        <div style={{ textAlign: 'center', marginBottom: isMiniTablet ? '1.25rem' : '1.75rem' }}>
          <div style={{ fontSize: isMiniTablet ? '0.74rem' : '0.82rem', fontWeight: 800, color: '#2563eb', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Keunggulan Utama
          </div>
          <h2 style={{ fontSize: isMiniTablet ? '1.65rem' : '2.1rem', fontWeight: 900, color: '#0f172a', margin: '0.25rem 0 0.45rem 0', letterSpacing: '-0.02em' }}>
            Mengapa Pemilik Usaha Memilih Catavor?
          </h2>
          <p style={{ color: '#64748b', fontSize: isMiniTablet ? '0.86rem' : '0.94rem', maxWidth: '720px', margin: '0 auto', lineHeight: 1.6 }}>
            Solusi terpadu untuk digitalisasi etalase produk, efisiensi pemesanan WhatsApp, dan branding toko fisik maupun online.
          </p>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: isExpandedPlus ? 'repeat(3, 1fr)' : 'repeat(2, 1fr)',
          gap: isMiniTablet ? '0.85rem' : '1rem'
        }}>
          {/* Card 1 */}
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '1.15rem',
            border: '1px solid #e2e8f0',
            padding: isMiniTablet ? '1.15rem' : '1.35rem 1.25rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
            boxShadow: '0 2px 8px -2px rgba(15, 23, 42, 0.05), 0 1px 3px rgba(15, 23, 42, 0.03)'
          }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '0.75rem',
              backgroundColor: 'rgba(37, 99, 235, 0.1)',
              border: '1px solid rgba(37, 99, 235, 0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#2563eb'
            }}>
              <Layers size={20} />
            </div>
            <h3 style={{ fontSize: isMiniTablet ? '0.98rem' : '1.05rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
              8 Format Spesialisasi Produk
            </h3>
            <p style={{ fontSize: isMiniTablet ? '0.8rem' : '0.86rem', color: '#64748b', margin: 0, lineHeight: 1.55 }}>
              Mendukung Barang Fisik, Kuliner, Jasa, Digital, Hewan, Tanaman, Properti, dan Otomotif dengan formulir atribut spesifik sesuai kebutuhan industri Anda.
            </p>
          </div>

          {/* Card 2 */}
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '1.15rem',
            border: '1px solid #e2e8f0',
            padding: isMiniTablet ? '1.15rem' : '1.35rem 1.25rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
            boxShadow: '0 2px 8px -2px rgba(15, 23, 42, 0.05), 0 1px 3px rgba(15, 23, 42, 0.03)'
          }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '0.75rem',
              backgroundColor: 'rgba(22, 163, 74, 0.1)',
              border: '1px solid rgba(22, 163, 74, 0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#16a34a'
            }}>
              <MessageCircle size={20} />
            </div>
            <h3 style={{ fontSize: isMiniTablet ? '0.98rem' : '1.05rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
              Pesanan Terstruktur WhatsApp
            </h3>
            <p style={{ fontSize: isMiniTablet ? '0.8rem' : '0.86rem', color: '#64748b', margin: 0, lineHeight: 1.55 }}>
              Tombol pesan otomatis mengisi nama produk, harga, varian, dan catatan sehingga penjual dan pembeli tidak perlu mengetik manual.
            </p>
          </div>

          {/* Card 3 */}
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '1.15rem',
            border: '1px solid #e2e8f0',
            padding: isMiniTablet ? '1.15rem' : '1.35rem 1.25rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
            boxShadow: '0 2px 8px -2px rgba(15, 23, 42, 0.05), 0 1px 3px rgba(15, 23, 42, 0.03)'
          }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '0.75rem',
              backgroundColor: 'rgba(217, 119, 6, 0.1)',
              border: '1px solid rgba(217, 119, 6, 0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#d97706'
            }}>
              <Palette size={20} />
            </div>
            <h3 style={{ fontSize: isMiniTablet ? '0.98rem' : '1.05rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
              Kustomisasi Identitas &amp; Tema
            </h3>
            <p style={{ fontSize: isMiniTablet ? '0.8rem' : '0.86rem', color: '#64748b', margin: 0, lineHeight: 1.55 }}>
              Sesuaikan warna tema katalog, foto profil toko, deskripsi usaha, tautan media sosial, serta jam operasional bisnis Anda.
            </p>
          </div>

          {/* Card 4 */}
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '1.15rem',
            border: '1px solid #e2e8f0',
            padding: isMiniTablet ? '1.15rem' : '1.35rem 1.25rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
            boxShadow: '0 2px 8px -2px rgba(15, 23, 42, 0.05), 0 1px 3px rgba(15, 23, 42, 0.03)'
          }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '0.75rem',
              backgroundColor: 'rgba(124, 58, 237, 0.1)',
              border: '1px solid rgba(124, 58, 237, 0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#7c3aed'
            }}>
              <PackageCheck size={20} />
            </div>
            <h3 style={{ fontSize: isMiniTablet ? '0.98rem' : '1.05rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
              Dashboard Manajemen Produk &amp; Stok
            </h3>
            <p style={{ fontSize: isMiniTablet ? '0.8rem' : '0.86rem', color: '#64748b', margin: 0, lineHeight: 1.55 }}>
              Kelola ratusan produk, atur status ketersediaan (Tersedia, Pre-Order, Buka Jadwal), kompresi WebP otomatis, dan kelola varian dari satu panel admin terpadu.
            </p>
          </div>

          {/* Card 5 */}
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '1.15rem',
            border: '1px solid #e2e8f0',
            padding: isMiniTablet ? '1.15rem' : '1.35rem 1.25rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
            boxShadow: '0 2px 8px -2px rgba(15, 23, 42, 0.05), 0 1px 3px rgba(15, 23, 42, 0.03)'
          }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '0.75rem',
              backgroundColor: 'rgba(8, 145, 178, 0.1)',
              border: '1px solid rgba(8, 145, 178, 0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#0891b2'
            }}>
              <ShieldCheck size={20} />
            </div>
            <h3 style={{ fontSize: isMiniTablet ? '0.98rem' : '1.05rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
              0% Biaya Komisi Transaksi
            </h3>
            <p style={{ fontSize: isMiniTablet ? '0.8rem' : '0.86rem', color: '#64748b', margin: 0, lineHeight: 1.55 }}>
              Seluruh hasil penjualan dari pelanggan 100% milik Anda seutuhnya. Tidak ada biaya transaksi tersembunyi per order.
            </p>
          </div>

          {/* Card 6 */}
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '1.15rem',
            border: '1px solid #e2e8f0',
            padding: isMiniTablet ? '1.15rem' : '1.35rem 1.25rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
            boxShadow: '0 2px 8px -2px rgba(15, 23, 42, 0.05), 0 1px 3px rgba(15, 23, 42, 0.03)'
          }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '0.75rem',
              backgroundColor: 'rgba(225, 29, 72, 0.1)',
              border: '1px solid rgba(225, 29, 72, 0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#e11d48'
            }}>
              <Globe size={20} />
            </div>
            <h3 style={{ fontSize: isMiniTablet ? '0.98rem' : '1.05rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
              Biolink Toko Mandiri Responsif
            </h3>
            <p style={{ fontSize: isMiniTablet ? '0.8rem' : '0.86rem', color: '#64748b', margin: 0, lineHeight: 1.55 }}>
              Miliki alamat katalog web pribadi (catavor.com/nama-usaha) yang super ringan dibuka dari ponsel pelanggan dan siap dipasang di profil media sosial.
            </p>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 3: CARA KERJA 3 LANGKAH (#steps-section)
          ========================================================================= */}
      <PublicFeaturedShowcase device="tablet" />

      <section id="steps-section" style={{
        maxWidth: 'var(--tablet-container-max, 960px)',
        margin: `0 auto ${sectionGap} auto`,
        padding: `0 ${sectionPadX}`,
        width: '100%',
        boxSizing: 'border-box',
        scrollMarginTop: '135px'
      }}>
        <div style={{ textAlign: 'center', marginBottom: isMiniTablet ? '1.25rem' : '1.75rem' }}>
          <div style={{ fontSize: isMiniTablet ? '0.74rem' : '0.82rem', fontWeight: 800, color: '#2563eb', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Kemudahan Operasional
          </div>
          <h2 style={{ fontSize: isMiniTablet ? '1.65rem' : '2.1rem', fontWeight: 900, color: '#0f172a', margin: '0.25rem 0 0.45rem 0', letterSpacing: '-0.02em' }}>
            Mulai dalam 3 Langkah Sederhana
          </h2>
          <p style={{ color: '#64748b', fontSize: isMiniTablet ? '0.86rem' : '0.94rem', maxWidth: '700px', margin: '0 auto', lineHeight: 1.6 }}>
            Buka katalog interaktif Anda dalam hitungan menit tanpa keahlian teknis pemrograman.
          </p>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: isExpandedPlus ? 'repeat(3, 1fr)' : '1fr',
          gap: isCompact ? '0.85rem' : '1rem'
        }}>
          {/* Step 1 */}
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '1.15rem',
            border: '1px solid #e2e8f0',
            padding: isMiniTablet ? '1.25rem 1.15rem' : '1.35rem 1.25rem',
            display: 'flex',
            flexDirection: isRegular ? 'row' : 'column',
            alignItems: isRegular ? 'center' : 'stretch',
            gap: isRegular ? '1.25rem' : '0.85rem',
            boxShadow: '0 2px 8px -2px rgba(15, 23, 42, 0.05), 0 1px 3px rgba(15, 23, 42, 0.03)'
          }}>
            <div style={{
              width: '38px',
              height: '38px',
              flexShrink: 0,
              borderRadius: '0.65rem',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 900,
              fontSize: '1.05rem',
              boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)'
            }}>
              1
            </div>
            <div style={{
              display: isRegular ? 'grid' : 'block',
              gridTemplateColumns: isRegular ? 'minmax(0, 1.1fr) minmax(0, 1fr)' : undefined,
              alignItems: 'center',
              gap: isRegular ? '1.25rem' : 0
            }}>
              <h3 style={{ fontSize: isMiniTablet ? '0.98rem' : '1.08rem', fontWeight: 800, margin: isRegular ? 0 : '0 0 0.35rem 0', color: '#0f172a' }}>
                Klaim Tautan &amp; Daftarkan Akun
              </h3>
              <p style={{ fontSize: isMiniTablet ? '0.82rem' : '0.86rem', color: '#475569', margin: 0, lineHeight: 1.55, maxWidth: isRegular ? '54ch' : undefined }}>
                Daftar gratis dalam 30 detik dan pilih slug nama toko Anda (contoh: <strong>catavor.com/usaha-anda</strong>).
              </p>
            </div>
          </div>

          {/* Step 2 */}
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '1.15rem',
            border: '1px solid #e2e8f0',
            padding: isMiniTablet ? '1.25rem 1.15rem' : '1.35rem 1.25rem',
            display: 'flex',
            flexDirection: isRegular ? 'row' : 'column',
            alignItems: isRegular ? 'center' : 'stretch',
            gap: isRegular ? '1.25rem' : '0.85rem',
            boxShadow: '0 2px 8px -2px rgba(15, 23, 42, 0.05), 0 1px 3px rgba(15, 23, 42, 0.03)'
          }}>
            <div style={{
              width: '38px',
              height: '38px',
              flexShrink: 0,
              borderRadius: '0.65rem',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 900,
              fontSize: '1.05rem',
              boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)'
            }}>
              2
            </div>
            <div style={{
              display: isRegular ? 'grid' : 'block',
              gridTemplateColumns: isRegular ? 'minmax(0, 1.1fr) minmax(0, 1fr)' : undefined,
              alignItems: 'center',
              gap: isRegular ? '1.25rem' : 0
            }}>
              <h3 style={{ fontSize: isMiniTablet ? '0.98rem' : '1.08rem', fontWeight: 800, margin: isRegular ? 0 : '0 0 0.35rem 0', color: '#0f172a' }}>
                Upload Produk &amp; Atur Tarif
              </h3>
              <p style={{ fontSize: isMiniTablet ? '0.82rem' : '0.86rem', color: '#475569', margin: 0, lineHeight: 1.55, maxWidth: isRegular ? '54ch' : undefined }}>
                Unggah foto produk, isi harga promo, kategori, profil bisnis, nomor WhatsApp, dan jam operasional.
              </p>
            </div>
          </div>

          {/* Step 3 */}
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '1.15rem',
            border: '1px solid #e2e8f0',
            padding: isMiniTablet ? '1.25rem 1.15rem' : '1.35rem 1.25rem',
            display: 'flex',
            flexDirection: isRegular ? 'row' : 'column',
            alignItems: isRegular ? 'center' : 'stretch',
            gap: isRegular ? '1.25rem' : '0.85rem',
            boxShadow: '0 2px 8px -2px rgba(15, 23, 42, 0.05), 0 1px 3px rgba(15, 23, 42, 0.03)'
          }}>
            <div style={{
              width: '38px',
              height: '38px',
              flexShrink: 0,
              borderRadius: '0.65rem',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 900,
              fontSize: '1.05rem',
              boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)'
            }}>
              3
            </div>
            <div style={{
              display: isRegular ? 'grid' : 'block',
              gridTemplateColumns: isRegular ? 'minmax(0, 1.1fr) minmax(0, 1fr)' : undefined,
              alignItems: 'center',
              gap: isRegular ? '1.25rem' : 0
            }}>
              <h3 style={{ fontSize: isMiniTablet ? '0.98rem' : '1.08rem', fontWeight: 800, margin: isRegular ? 0 : '0 0 0.35rem 0', color: '#0f172a' }}>
                Bagikan Biolink &amp; Terima Pesanan
              </h3>
              <p style={{ fontSize: isMiniTablet ? '0.82rem' : '0.86rem', color: '#475569', margin: 0, lineHeight: 1.55, maxWidth: isRegular ? '54ch' : undefined }}>
                Pasang link di bio media sosial (Instagram, TikTok, WhatsApp). Pelanggan memesan langsung ke WhatsApp atau transaksi terproteksi Rekber Syariah.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 4: KEMITRAAN RESMI REKBER & TRANSAKSI AMAN ESCROW (#escrow-partner)
          ========================================================================= */}
      {rekberEnabled && (
      <section id="escrow-partner" style={{
        maxWidth: 'var(--tablet-container-max, 960px)',
        margin: `0 auto ${sectionGap} auto`,
        padding: `0 ${sectionPadX}`,
        width: '100%',
        boxSizing: 'border-box',
        scrollMarginTop: '135px'
      }}>
        <TransactionGuide partner={effectivePartnerName}>
        {/* Section Header */}
        <div style={{ textAlign: 'center', marginBottom: isMiniTablet ? '1.25rem' : '1.75rem' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            backgroundColor: '#f0fdf4',
            color: '#166534',
            border: '1px solid #bbf7d0',
            padding: isMiniTablet ? '0.35rem 0.95rem' : '0.4rem 1.05rem',
            borderRadius: '999px',
            fontSize: isMiniTablet ? '0.76rem' : '0.84rem',
            fontWeight: 800,
            marginBottom: '0.65rem'
          }}>
            <ShieldCheck size={16} color="#166534" />
            <span>Kemitraan Resmi &amp; Transaksi Aman Escrow</span>
          </div>
          <h2 style={{ fontSize: isMiniTablet ? '1.65rem' : '2.1rem', fontWeight: 900, color: '#0f172a', margin: '0 0 0.5rem 0', letterSpacing: '-0.02em', lineHeight: 1.25 }}>
            Belanja Tenang &amp; Bebas Ragu Bersama <span style={{ color: '#2563eb' }}>{effectivePartnerName}</span>
          </h2>
          <p style={{ fontSize: isMiniTablet ? '0.86rem' : '0.94rem', color: '#64748b', lineHeight: 1.6, maxWidth: '750px', margin: '0 auto' }}>
            Platform {identity.brandName} bekerja sama resmi dengan <strong>{effectivePartnerName}</strong> (<a href={effectiveRekberUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#1d4ed8', textDecoration: 'none', fontWeight: 700, minHeight: '44px', display: 'inline-flex', alignItems: 'center' }}>{effectiveRekberDomain}</a>) guna menghadirkan fasilitas rekening bersama pihak ketiga yang amanah, adil, transparan, dan 100% bebas riba.
          </p>
        </div>

        {/* 2-Column Cards Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: isMiniTablet ? '1fr' : 'repeat(2, 1fr)',
          gap: isMiniTablet ? '0.85rem' : '1.15rem',
          marginBottom: '1.25rem'
        }}>
          {/* Card 1: What is Escrow & Protection */}
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '1.15rem',
            border: '1px solid #e2e8f0',
            padding: isMiniTablet ? '1.25rem 1.15rem' : '1.45rem 1.35rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.85rem',
            boxShadow: '0 4px 16px rgba(15, 23, 42, 0.05)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '0.75rem',
                backgroundColor: '#eff6ff',
                color: '#1d4ed8',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                border: '1px solid #bfdbfe'
              }}>
                <Scale size={20} />
              </div>
              <div>
                <h3 style={{ fontSize: isMiniTablet ? '1rem' : '1.12rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
                  Apa Itu Rekening Bersama (Escrow)?
                </h3>
                <span style={{ fontSize: '0.76rem', color: '#64748b', fontWeight: 600 }}>
                  Perlindungan transaksi netral antara Pembeli &amp; Penjual
                </span>
              </div>
            </div>

            <p style={{ fontSize: isMiniTablet ? '0.82rem' : '0.88rem', color: '#475569', lineHeight: 1.55, margin: 0 }}>
              Catavor adalah direktori dan katalog usaha langsung tanpa memotong komisi penjualan sepeser pun (0% komisi). Namun, saat bertransaksi jarak jauh antar kota atau untuk barang bernilai tinggi, rasa khawatir tertipu sering kali menjadi kendala.
            </p>

            <div style={{
              padding: '0.75rem 0.95rem',
              borderRadius: '0.75rem',
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              fontSize: isMiniTablet ? '0.78rem' : '0.84rem',
              color: '#334155',
              lineHeight: 1.55
            }}>
              <strong>Cara Kerja Proteksi:</strong> Dana pembayaran pembeli ditampung sementara di rekening escrow resmi mitra. Uang <em>tidak akan diteruskan</em> ke penjual hingga pembeli menerima dan memverifikasi barang dalam kondisi baik.
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', borderTop: '1px solid #e2e8f0', paddingTop: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem' }}>
                <CheckCircle2 size={16} color="#16a34a" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                <div style={{ fontSize: isMiniTablet ? '0.78rem' : '0.84rem', color: '#475569', lineHeight: 1.5 }}>
                  <strong style={{ color: '#0f172a' }}>Bagi Pembeli:</strong> Tenang dan bebas risiko penipuan online. Barang pasti dikirim atau dana kembali utuh.
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem' }}>
                <CheckCircle2 size={16} color="#16a34a" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                <div style={{ fontSize: isMiniTablet ? '0.78rem' : '0.84rem', color: '#475569', lineHeight: 1.5 }}>
                  <strong style={{ color: '#0f172a' }}>Bagi Penjual:</strong> Meningkatkan kepercayaan calon pembeli luar kota secara instan sehingga penjualan lebih cepat closing.
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Official Partner Profile */}
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '1.15rem',
            border: '1.5px solid #bfdbfe',
            padding: isMiniTablet ? '1.25rem 1.15rem' : '1.45rem 1.35rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.85rem',
            boxShadow: '0 4px 16px rgba(37, 99, 235, 0.08)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '0.75rem',
                backgroundColor: rekberLogoUrl ? '#ffffff' : 'rgba(22, 163, 74, 0.1)',
                color: '#16a34a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                border: rekberLogoUrl ? '1.5px solid #bfdbfe' : '1px solid rgba(22, 163, 74, 0.25)',
                padding: rekberLogoUrl ? '4px' : 0,
                overflow: 'hidden'
              }}>
                {rekberLogoUrl ? (
                  <img
                    src={rekberLogoUrl}
                    alt={rekberPartnerName || 'Rekber Syariah'}
                    width={36}
                    height={36}
                    loading="lazy"
                    decoding="async"
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                  />
                ) : (
                  <BadgeCheck size={22} />
                )}
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <h3 style={{ fontSize: isMiniTablet ? '1.05rem' : isRegular ? '1.12rem' : '1.2rem', fontWeight: 900, margin: 0, color: '#0f172a' }}>
                    {effectivePartnerName}
                  </h3>
                  <span style={{
                    fontSize: '0.65rem',
                    fontWeight: 800,
                    backgroundColor: 'rgba(22, 163, 74, 0.12)',
                    color: '#166534',
                    padding: '0.12rem 0.5rem',
                    borderRadius: '999px',
                    border: '1px solid rgba(22, 163, 74, 0.25)'
                  }}>
                    TERVERIFIKASI
                  </span>
                </div>
                <span style={{ fontSize: '0.76rem', color: '#2563eb', fontWeight: 700 }}>
                  Mitra Escrow Resmi Platform {identity.brandName}
                </span>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: isRegular ? '1fr' : 'repeat(2, 1fr)', gap: '0.65rem' }}>
              <div style={{ padding: '0.65rem 0.85rem', backgroundColor: '#f8fafc', borderRadius: '0.65rem', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.15rem' }}>Sistem Transaksi</div>
                <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a' }}>Grup WA 3 Pihak</div>
              </div>
              <div style={{ padding: '0.65rem 0.85rem', backgroundColor: '#f8fafc', borderRadius: '0.65rem', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.15rem' }}>Prinsip Syariah</div>
                <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#15803d' }}>Amanah &amp; Bebas Riba</div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', backgroundColor: '#f8fafc', padding: '0.75rem 0.95rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', fontSize: '0.82rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: '#64748b', fontWeight: 600 }}>Situs Web Resmi:</span>
                <a
                  href={effectiveRekberUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: '#2563eb', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.35rem', textDecoration: 'none', minHeight: '44px' }}
                >
                  <span>{effectiveRekberDomain}</span>
                  <ExternalLink size={13} />
                </a>
              </div>
              <div style={{ height: '1px', backgroundColor: '#f1f5f9' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: '#64748b', fontWeight: 600 }}>WhatsApp Admin:</span>
                <a
                  href={`https://wa.me/${effectiveRekberWA}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: '#15803d', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.35rem', textDecoration: 'none', minHeight: '44px' }}
                >
                  <MessageCircle size={14} />
                  <span>+{effectiveRekberWA}</span>
                </a>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: isRegular ? 'column' : 'row', gap: '0.65rem', marginTop: 'auto' }}>
              <a
                href={effectiveRekberUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  flex: 1,
                  minHeight: '44px',
                  padding: '0 0.85rem',
                  borderRadius: '0.65rem',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  color: '#334155',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  textDecoration: 'none',
                  boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)'
                }}
              >
                <ExternalLink size={14} />
                <span>Kunjungi Situs</span>
              </a>
              <a
                href={`https://wa.me/${effectiveRekberWA}?text=${encodeURIComponent(`Halo Admin ${effectivePartnerName}, saya ingin berkonsultasi mengenai transaksi pembelian barang melalui platform Catavor.`)}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  flex: 1,
                  minHeight: '44px',
                  padding: '0 0.85rem',
                  borderRadius: '0.65rem',
                  backgroundColor: '#15803d',
                  color: '#ffffff',
                  fontSize: '0.84rem',
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  textDecoration: 'none',
                  boxShadow: '0 4px 12px rgba(22, 163, 74, 0.25)'
                }}
              >
                <MessageCircle size={15} />
                <span>Hubungi Rekber</span>
              </a>
            </div>
          </div>
        </div>

        {/* 4-Step Interactive Escrow Flow Card */}
        <div style={{
          backgroundColor: '#ffffff',
          borderRadius: '1.15rem',
          border: '1px solid #e2e8f0',
          padding: isMiniTablet ? '1.25rem 1.15rem' : '1.5rem 1.45rem',
          boxShadow: '0 4px 16px rgba(15, 23, 42, 0.05)'
        }}>
          <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
            <span style={{ fontSize: isMiniTablet ? '0.72rem' : '0.8rem', fontWeight: 800, color: '#2563eb', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Panduan Transaksi Mudah
            </span>
            <h3 style={{ fontSize: isMiniTablet ? '1.15rem' : '1.35rem', fontWeight: 900, color: '#0f172a', margin: '0.25rem 0 0.35rem 0' }}>
              Bagaimana Alur Transaksi via Rekber di Catavor?
            </h3>
            <p style={{ fontSize: isMiniTablet ? '0.8rem' : '0.88rem', color: '#64748b', margin: 0 }}>
              Proses aman, transparan, dan terkoordinasi dalam 4 langkah terarah
            </p>
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: isWide ? 'repeat(4, 1fr)' : 'repeat(2, 1fr)',
            gap: isMiniTablet ? '0.75rem' : '0.85rem',
            marginBottom: '1.25rem'
          }}>
            <div style={{ padding: '0.85rem', borderRadius: '0.75rem', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <div style={{ width: '28px', height: '28px', borderRadius: '6px', backgroundColor: '#2563eb', color: '#ffffff', fontWeight: 900, fontSize: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(37, 99, 235, 0.25)' }}>1</div>
              <h4 style={{ fontSize: '0.92rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>Pilih &amp; Sepakati</h4>
              <p style={{ fontSize: '0.78rem', color: '#475569', margin: 0, lineHeight: 1.5 }}>
                Pilih produk di katalog merchant dan pilih transaksi aman Rekber bersama penjual.
              </p>
            </div>

            <div style={{ padding: '0.85rem', borderRadius: '0.75rem', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <div style={{ width: '28px', height: '28px', borderRadius: '6px', backgroundColor: '#2563eb', color: '#ffffff', fontWeight: 900, fontSize: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(37, 99, 235, 0.25)' }}>2</div>
              <h4 style={{ fontSize: '0.92rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>Grup WA 3 Pihak</h4>
              <p style={{ fontSize: '0.78rem', color: '#475569', margin: 0, lineHeight: 1.5 }}>
                Admin Rekber Syariah membuatkan grup WhatsApp resmi bersama Pembeli &amp; Penjual.
              </p>
            </div>

            <div style={{ padding: '0.85rem', borderRadius: '0.75rem', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <div style={{ width: '28px', height: '28px', borderRadius: '6px', backgroundColor: '#2563eb', color: '#ffffff', fontWeight: 900, fontSize: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(37, 99, 235, 0.25)' }}>3</div>
              <h4 style={{ fontSize: '0.92rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>Setor &amp; Kirim</h4>
              <p style={{ fontSize: '0.78rem', color: '#475569', margin: 0, lineHeight: 1.5 }}>
                Pembeli transfer ke escrow. Setelah diverifikasi aman, Penjual mengirimkan barang pesanan.
              </p>
            </div>

            <div style={{ padding: '0.85rem', borderRadius: '0.75rem', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <div style={{ width: '28px', height: '28px', borderRadius: '6px', backgroundColor: '#15803d', color: '#ffffff', fontWeight: 900, fontSize: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(22, 163, 74, 0.25)' }}>4</div>
              <h4 style={{ fontSize: '0.92rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>Cek &amp; Cair</h4>
              <p style={{ fontSize: '0.78rem', color: '#475569', margin: 0, lineHeight: 1.5 }}>
                Pembeli menerima paket &amp; cek isi. Saat dinyatakan sesuai, dana langsung dicairkan ke Penjual.
              </p>
            </div>
          </div>

          {/* Buyer Tips Callout */}
          <div style={{
            padding: '0.85rem 1.15rem',
            borderRadius: '0.75rem',
            backgroundColor: '#eff6ff',
            border: '1px solid #bfdbfe',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.85rem'
          }}>
            <div style={{
              width: '32px',
              height: '32px',
              borderRadius: '0.55rem',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              marginTop: '0.1rem'
            }}>
              <MessageCircle size={16} />
            </div>
            <div style={{ flex: 1, fontSize: isMiniTablet ? '0.78rem' : '0.86rem', color: '#1e3a8a', lineHeight: 1.55 }}>
              <strong style={{ color: '#0f172a', display: 'block', marginBottom: '0.2rem', fontSize: isMiniTablet ? '0.82rem' : '0.92rem' }}>
                Tips Pembeli: Bagaimana Jika Penjual Belum Mengaktifkan Tombol Rekber?
              </strong>
              Jika opsi Rekber belum tampil di katalog, jangan ragu untuk <strong>meminta langsung via chat WhatsApp</strong>:
              <div style={{
                marginTop: '0.45rem',
                padding: '0.45rem 0.85rem',
                borderRadius: '0.55rem',
                backgroundColor: '#ffffff',
                border: '1px dashed #bfdbfe',
                color: '#0f172a',
                fontStyle: 'italic',
                fontWeight: 600,
                fontSize: isMiniTablet ? '0.78rem' : '0.84rem'
              }}>
                &ldquo;Halo kak, saya ingin pesan produk ini. Apakah pembayarannya bisa melalui mitra resmi Rekber Syariah ({effectiveRekberDomain})? Terima kasih.&rdquo;
              </div>
            </div>
          </div>
        </div>
        </TransactionGuide>
      </section>
      )}

      {/* =========================================================================
          SECTION 5: PAKET & HARGA (#pricing-section)
          ========================================================================= */}
      <section id="pricing-section" style={{
        maxWidth: 'var(--tablet-container-max, 960px)',
        margin: `0 auto ${sectionGap} auto`,
        padding: `0 ${sectionPadX}`,
        width: '100%',
        boxSizing: 'border-box',
        scrollMarginTop: '135px'
      }}>
        <div style={{ textAlign: 'center', marginBottom: isMiniTablet ? '1.25rem' : '1.75rem' }}>
          <div style={{ fontSize: isMiniTablet ? '0.74rem' : '0.82rem', fontWeight: 800, color: '#2563eb', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Investasi Terjangkau
          </div>
          <h2 style={{ fontSize: isMiniTablet ? '1.65rem' : '2.1rem', fontWeight: 900, color: '#0f172a', margin: '0.25rem 0 0.45rem 0', letterSpacing: '-0.02em' }}>
            Pilihan Paket Sesuai Skala Usaha
          </h2>
          <p style={{ color: '#64748b', fontSize: isMiniTablet ? '0.86rem' : '0.94rem', maxWidth: '640px', margin: '0 auto 1rem auto', lineHeight: 1.6 }}>
            Mulai gratis selamanya untuk pemula, atau upgrade ke Pro untuk fitur tanpa batas.
          </p>

          {/* Monthly Billing Indicator (Monthly Only) */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.4rem 1.15rem',
            borderRadius: '999px',
            backgroundColor: '#eff6ff',
            border: '1px solid #bfdbfe',
            color: '#1d4ed8',
            fontSize: '0.84rem',
            fontWeight: 700
          }}>
            <Calendar size={15} />
            <span>Tagihan Bulanan (1 Bulan)</span>
          </div>
        </div>

        {/* On Tablet Mini: Interactive Segmented Tab Switcher for 3 Plans */}
        {useTabbedPricing && (
          <div style={{
            display: 'flex',
            backgroundColor: '#ffffff',
            padding: '0.35rem',
            borderRadius: '0.75rem',
            border: '1px solid #e2e8f0',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
            marginBottom: '1rem'
          }}>
            {(['free', 'pro_starter', 'pro_business'] as const).map(planKey => {
              const isSelected = selectedPlanTab === planKey;
              const label = planKey === 'free' ? 'Gratis' : planKey === 'pro_starter' ? 'Pro Starter' : 'Pro Bisnis';
              return (
                <button
                  key={planKey}
                  type="button"
                  onClick={() => setSelectedPlanTab(planKey)}
                  style={{
                    flex: 1,
                    minHeight: '44px',
                    padding: '0.5rem',
                    borderRadius: '0.55rem',
                    border: 'none',
                    backgroundColor: isSelected ? '#2563eb' : 'transparent',
                    color: isSelected ? '#ffffff' : '#64748b',
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    boxShadow: isSelected ? '0 2px 8px rgba(37, 99, 235, 0.25)' : 'none'
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}

        {/* Pricing Cards Grid (Mini shows selected card or all 3 on wide tablet) */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: isExpandedPlus ? 'repeat(3, 1fr)' : useTabbedPricing ? '1fr' : 'repeat(2, 1fr)',
          gap: useTabbedPricing ? '1rem' : '1.15rem'
        }}>
          {(() => {
            const freePlan: Partial<DynamicSubscriptionPlan> = subscriptionPlans.find(p => p.code === 'free') || {
              code: 'free',
              name: 'Gratis',
              badge_label: 'Pemula',
              description: 'Cocok untuk usaha rintisan yang baru memulai digitalisasi produk & katalog online.',
              price_monthly: 0,
              max_items: 15,
              storage_limit_bytes: 100 * 1024 * 1024,
              max_images_per_item: 10,
              has_custom_domain: false,
              has_verified_badge: false,
              has_priority_search: false,
              has_priority_support: false
            };
            const starterPlan: Partial<DynamicSubscriptionPlan> = subscriptionPlans.find(p => p.code === 'pro_starter') || {
              code: 'pro_starter',
              name: 'Pro Starter',
              badge_label: 'Populer',
              description: 'Untuk toko aktif & UKM berkembang dengan kuota item besar & branding mandiri.',
              price_monthly: 30000,
              max_items: 150,
              storage_limit_bytes: 2 * 1024 * 1024 * 1024,
              max_images_per_item: 10,
              has_custom_domain: false,
              has_verified_badge: true,
              has_priority_search: true,
              has_priority_support: false,
              is_highlighted: true
            };
            const bizPlan: Partial<DynamicSubscriptionPlan> = subscriptionPlans.find(p => p.code === 'pro_business') || {
              code: 'pro_business',
              name: 'Pro Bisnis',
              badge_label: 'Unlimited + Domain',
              description: 'Solusi terlengkap dengan postingan tak terbatas dan alamat website domain Anda sendiri.',
              price_monthly: 129000,
              max_items: -1,
              storage_limit_bytes: 10 * 1024 * 1024 * 1024,
              max_images_per_item: 10,
              has_custom_domain: true,
              has_verified_badge: true,
              has_priority_search: true,
              has_priority_support: true
            };
            const freePricing = resolvePlanPricing(freePlan);
            const starterPricing = resolvePlanPricing(starterPlan);
            const bizPricing = resolvePlanPricing(bizPlan);
            const freeHL = resolvePlanHighlight(freePlan);
            const starterHL = resolvePlanHighlight(starterPlan);
            const bizHL = resolvePlanHighlight(bizPlan);
            const freeFeatures = getPlanFeaturesList(freePlan);
            const starterFeatures = getPlanFeaturesList(starterPlan);
            const bizFeatures = getPlanFeaturesList(bizPlan);
            return (
              <>
          {/* Plan 1: Free */}
          {(!useTabbedPricing || selectedPlanTab === 'free') && (
            <div style={{
              backgroundColor: freeHL.surfaceBg,
              borderRadius: '1.15rem',
              border: freeHL.borderStyle,
              padding: isMiniTablet ? '1.35rem 1.25rem' : '1.45rem 1.35rem',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              boxShadow: freeHL.glowShadow,
              position: 'relative'
            }}>
              {freeHL.isHighlighted && freeHL.badgeText && (
                <div style={{
                  position: 'absolute',
                  top: '-0.7rem',
                  right: '1.25rem',
                  background: freeHL.badgeBg,
                  color: freeHL.badgeTextColor,
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  padding: '0.15rem 0.65rem',
                  borderRadius: '999px',
                  textTransform: 'uppercase'
                }}>
                  {freeHL.badgeText}
                </div>
              )}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 800, color: freeHL.isHighlighted ? freeHL.accentColor : '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    {freePlan.name || 'Gratis'}
                  </span>
                  <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#166534', backgroundColor: 'rgba(22, 163, 74, 0.12)', padding: '0.15rem 0.55rem', borderRadius: '999px' }}>
                    {freePricing.effectivePrice === 0 ? 'Rp 0' : `Rp ${freePricing.effectivePrice.toLocaleString('id-ID')}`}
                  </span>
                </div>
                <div style={{ margin: '0.35rem 0 0.55rem 0' }}>
                  <PlanPriceDisplay
                    plan={freePlan}
                    accentColor="#0f172a"
                    priceColor="#0f172a"
                    mutedColor="#64748b"
                    size="lg"
                    periodLabel={freePricing.effectivePrice > 0 ? '/ bulan' : '/ selamanya'}
                    freeLabel="Rp 0"
                  />
                </div>
                <p style={{ fontSize: isMiniTablet ? '0.78rem' : '0.84rem', color: '#64748b', marginBottom: '0.85rem', lineHeight: 1.5 }}>
                  {freePlan.description || 'Cocok untuk usaha rintisan yang baru memulai digitalisasi produk & katalog online.'}
                </p>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: isMiniTablet ? '0.78rem' : '0.84rem', color: '#334155' }}>
                  {freeFeatures.map((feat, idx) => (
                    <li key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: feat.included ? '#334155' : '#64748b' }}>
                      {feat.included ? <Check size={16} color="#15803d" /> : <X size={16} color="#64748b" />}
                      <span style={{ fontWeight: feat.highlight ? 700 : 400 }}>{feat.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (onSelectPlan) {
                    onSelectPlan('free', 'monthly');
                  } else {
                    onOpenLogin();
                  }
                }}
                style={{
                  width: '100%',
                  minHeight: '44px',
                  padding: '0 1.15rem',
                  borderRadius: '0.65rem',
                  backgroundColor: freeHL.isHighlighted ? '#15803d' : '#f8fafc',
                  border: freeHL.isHighlighted ? 'none' : '1px solid #cbd5e1',
                  color: freeHL.isHighlighted ? '#ffffff' : '#0f172a',
                  fontSize: '0.86rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  marginTop: '1.25rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.15s ease'
                }}
              >
                Daftar Gratis Sekarang
              </button>
            </div>
          )}

          {/* Plan 2: Pro Starter */}
          {(!useTabbedPricing || selectedPlanTab === 'pro_starter') && (
            <div style={{
              backgroundColor: starterHL.surfaceBg,
              borderRadius: '1.15rem',
              border: starterHL.borderStyle,
              padding: isMiniTablet ? '1.35rem 1.25rem' : '1.45rem 1.35rem',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              boxShadow: starterHL.glowShadow,
              position: 'relative'
            }}>
              {(starterHL.isHighlighted || Boolean(starterPlan.badge_label)) && (
                <div style={{
                  position: 'absolute',
                  top: '-0.7rem',
                  right: '1.25rem',
                  background: starterHL.isHighlighted ? starterHL.badgeBg : '#64748b',
                  color: starterHL.isHighlighted ? starterHL.badgeTextColor : '#ffffff',
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  padding: '0.15rem 0.65rem',
                  borderRadius: '999px',
                  textTransform: 'uppercase'
                }}>
                  {starterHL.badgeText || starterPlan.badge_label}
                </div>
              )}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0369a1', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    {starterPlan.name || 'Pro Starter'}
                  </span>
                </div>
                <div style={{ margin: '0.35rem 0 0.55rem 0' }}>
                  <PlanPriceDisplay
                    plan={starterPlan}
                    accentColor="#0369a1"
                    priceColor="#0369a1"
                    mutedColor="#64748b"
                    size="lg"
                    periodLabel={starterPricing.effectivePrice > 0 ? '/ bulan' : ''}
                  />
                </div>
                <p style={{ fontSize: isMiniTablet ? '0.78rem' : '0.84rem', color: '#64748b', marginBottom: '0.85rem', lineHeight: 1.5 }}>
                  {starterPlan.description || 'Untuk toko aktif & UKM berkembang dengan kuota item besar & branding mandiri.'}
                </p>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: isMiniTablet ? '0.78rem' : '0.84rem', color: '#0f172a' }}>
                  {starterFeatures.map((feat, idx) => (
                    <li key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: feat.included ? '#0f172a' : '#64748b' }}>
                      {feat.included ? <CheckCheck size={16} color="#0369a1" /> : <X size={16} color="#64748b" />}
                      <span style={{ fontWeight: feat.highlight ? 700 : 400 }}>{feat.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (onSelectPlan) {
                    onSelectPlan('pro_starter', 'monthly');
                  } else {
                    onOpenLogin();
                  }
                }}
                style={{
                  width: '100%',
                  minHeight: '44px',
                  padding: '0 1.15rem',
                  borderRadius: '0.65rem',
                  backgroundColor: '#0369a1',
                  backgroundImage: 'linear-gradient(135deg, #0369a1 0%, #075985 100%)',
                  border: 'none',
                  color: '#ffffff',
                  fontSize: '0.86rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  marginTop: '1.25rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  boxShadow: '0 4px 12px rgba(2, 132, 199, 0.25)'
                }}
              >
                <span>Pilih {starterPlan.name || 'Pro Starter'}</span>
                <ArrowRight size={15} />
              </button>
            </div>
          )}

          {/* Plan 3: Pro Bisnis */}
          {(!useTabbedPricing || selectedPlanTab === 'pro_business') && (
            <div style={{
              backgroundColor: bizHL.surfaceBg,
              borderRadius: '1.15rem',
              border: bizHL.borderStyle,
              padding: isMiniTablet ? '1.35rem 1.25rem' : '1.45rem 1.35rem',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              boxShadow: bizHL.glowShadow,
              position: 'relative',
              gridColumn: isExpandedPlus || useTabbedPricing ? undefined : '1 / -1'
            }}>
              {(bizHL.isHighlighted || Boolean(bizPlan.badge_label)) && (
                <div style={{
                  position: 'absolute',
                  top: '-0.7rem',
                  right: '1.25rem',
                  background: bizHL.isHighlighted ? bizHL.badgeBg : '#64748b',
                  color: bizHL.isHighlighted ? bizHL.badgeTextColor : '#ffffff',
                  fontSize: '0.68rem',
                  fontWeight: 900,
                  padding: '0.15rem 0.65rem',
                  borderRadius: '999px',
                  textTransform: 'uppercase'
                }}>
                  {bizHL.badgeText || bizPlan.badge_label}
                </div>
              )}
              <div style={{
                display: isRegular ? 'grid' : 'block',
                gridTemplateColumns: isRegular ? 'minmax(0, 1fr) minmax(0, 1.05fr)' : undefined,
                gap: isRegular ? '0 1.5rem' : 0,
                alignItems: 'start'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#b45309', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    {bizPlan.name || 'Pro Bisnis'}
                  </span>
                </div>
                <div style={{ margin: '0.35rem 0 0.55rem 0' }}>
                  <PlanPriceDisplay
                    plan={bizPlan}
                    accentColor="#b45309"
                    priceColor="#b45309"
                    mutedColor="#64748b"
                    size="lg"
                    periodLabel={bizPricing.effectivePrice > 0 ? '/ bulan' : ''}
                  />
                </div>
                <p style={{ fontSize: isMiniTablet ? '0.78rem' : '0.84rem', color: '#64748b', marginBottom: '0.85rem', lineHeight: 1.5 }}>
                  {bizPlan.description || 'Solusi terlengkap dengan postingan tak terbatas dan alamat website domain Anda sendiri.'}
                </p>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gridColumn: isRegular ? 2 : undefined, gridRow: isRegular ? '1 / span 4' : undefined, alignSelf: isRegular ? 'stretch' : undefined, alignContent: isRegular ? 'space-between' : undefined, gridTemplateColumns: useTabbedPricing || isRegular ? 'minmax(0, 1fr)' : 'repeat(2, minmax(0, 1fr))', gap: '0.5rem 1.25rem', fontSize: isMiniTablet ? '0.78rem' : '0.84rem', color: '#0f172a' }}>
                  {bizFeatures.map((feat, idx) => (
                    <li key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: feat.included ? '#0f172a' : '#64748b' }}>
                      {feat.included ? <CheckCheck size={16} color="#b45309" /> : <X size={16} color="#64748b" />}
                      <span style={{ fontWeight: feat.highlight ? 700 : 400 }}>{feat.label}</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => {
                    if (onSelectPlan) {
                      onSelectPlan('pro_business', 'monthly');
                    } else {
                      onOpenLogin();
                    }
                  }}
                  style={{
                    width: isRegular ? 'fit-content' : '100%',
                    minWidth: isRegular ? '240px' : undefined,
                    minHeight: '44px',
                    padding: isRegular ? '0 1.6rem' : '0 1.15rem',
                    borderRadius: '0.65rem',
                    backgroundColor: '#f59e0b',
                    backgroundImage: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                    border: 'none',
                    color: '#000000',
                    fontSize: '0.86rem',
                    fontWeight: 900,
                    cursor: 'pointer',
                    marginTop: isRegular ? '1rem' : '1.25rem',
                    gridColumn: isRegular ? 1 : undefined,
                    gridRow: isRegular ? 4 : undefined,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.45rem',
                    boxShadow: '0 4px 12px rgba(245, 158, 11, 0.25)'
                  }}
                >
                  <span>Pilih {bizPlan.name || 'Pro Bisnis'}</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>
          )}
              </>
            );
          })()}
        </div>
      </section>

      {/* =========================================================================
          SECTION 6: FAQ ACCORDION (#faq-section)
          ========================================================================= */}
      <section id="faq-section" style={{
        maxWidth: 'var(--tablet-container-max, 960px)',
        margin: `0 auto ${sectionGap} auto`,
        padding: `0 ${sectionPadX}`,
        width: '100%',
        boxSizing: 'border-box',
        scrollMarginTop: '135px'
      }}>
        <div style={{ textAlign: 'center', marginBottom: isMiniTablet ? '1.25rem' : '1.75rem' }}>
          <div style={{ fontSize: isMiniTablet ? '0.74rem' : '0.82rem', fontWeight: 800, color: '#2563eb', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Pusat Bantuan
          </div>
          <h2 style={{ fontSize: isMiniTablet ? '1.65rem' : '2.1rem', fontWeight: 900, color: '#0f172a', margin: '0.25rem 0 0.45rem 0', letterSpacing: '-0.02em' }}>
            Pertanyaan yang Sering Diajukan
          </h2>
        </div>

        <div style={{ maxWidth: '840px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          {(faqs && faqs.length > 0
            ? faqs
            : LANDING_FAQS.map((f, i) => ({ id: i, question: f.q, answer: f.a, category: 'Umum', sort_order: i + 1, is_active: true }))
          ).map((faq, idx) => {
            const isOpen = openFaqIndex === idx;
            const questionText = interpolatePlatformText(faq.question, platformSettings || {});
            const answerText = interpolatePlatformText(faq.answer, platformSettings || {});
            return (
              <div
                key={faq.id || idx}
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: '0.85rem',
                  border: isOpen ? '1.5px solid #93c5fd' : '1px solid #e2e8f0',
                  overflow: 'hidden',
                  transition: 'all 0.15s ease',
                  boxShadow: isOpen ? '0 4px 15px rgba(37, 99, 235, 0.08)' : '0 1px 3px rgba(0, 0, 0, 0.04)'
                }}
              >
                <div
                  onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                  style={{
                    padding: isMiniTablet ? '0.95rem 1.15rem' : '1.1rem 1.35rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    userSelect: 'none'
                  }}
                >
                  <h3 style={{ fontSize: isMiniTablet ? '0.88rem' : '0.98rem', fontWeight: 700, color: '#0f172a', margin: 0, paddingRight: '0.75rem', lineHeight: 1.45 }}>
                    {questionText}
                  </h3>
                  <ChevronDown
                    size={18}
                    style={{
                      color: isOpen ? '#2563eb' : '#94a3b8',
                      transform: isOpen ? 'rotate(180deg)' : 'none',
                      transition: 'transform 0.2s ease',
                      flexShrink: 0
                    }}
                  />
                </div>
                {isOpen && (
                  <div style={{
                    padding: isMiniTablet ? '0 1.15rem 0.95rem 1.15rem' : '0 1.35rem 1.1rem 1.35rem',
                    fontSize: isMiniTablet ? '0.82rem' : '0.9rem',
                    color: '#475569',
                    lineHeight: 1.6,
                    borderTop: '1px solid #f1f5f9',
                    paddingTop: '0.75rem'
                  }}>
                    {answerText}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* =========================================================================
          SECTION 7: BOTTOM HERO CTA BANNER
          ========================================================================= */}
      <section style={{
        maxWidth: 'var(--tablet-container-max, 960px)',
        margin: `0 auto ${sectionGap} auto`,
        padding: `0 ${sectionPadX}`,
        width: '100%',
        boxSizing: 'border-box'
      }}>
        <div style={{
          padding: isMiniTablet ? '2rem 1.35rem' : '2.75rem 2.25rem',
          borderRadius: '1.35rem',
          backgroundColor: '#1e3a8a',
          backgroundImage: 'linear-gradient(135deg, #1e3a8a 0%, #1d4ed8 50%, #2563eb 100%)',
          color: '#ffffff',
          textAlign: 'center',
          boxShadow: '0 16px 36px -10px rgba(37, 99, 235, 0.35)',
          position: 'relative',
          overflow: 'hidden'
        }}>
          <div style={{ position: 'relative', zIndex: 2, maxWidth: '680px', margin: '0 auto' }}>
            <h2 style={{ fontSize: isMiniTablet ? '1.65rem' : '2.1rem', fontWeight: 900, marginBottom: '0.65rem', letterSpacing: '-0.02em', color: '#ffffff', lineHeight: 1.25 }}>
              Siap Memulai Digitalisasi Katalog Bisnis Anda?
            </h2>
            <p style={{ fontSize: isMiniTablet ? '0.86rem' : '0.96rem', color: '#dbeafe', marginBottom: '1.5rem', lineHeight: 1.6, maxWidth: '640px', margin: '0 auto 1.5rem auto' }}>
              Daftar sekarang dan publikasikan katalog produk interaktif Anda dalam 60 detik. Gratis selamanya tanpa kartu kredit.
            </p>
            <button
              type="button"
              onClick={onRegister || onOpenLogin}
              style={{
                minHeight: '44px',
                padding: '0 2rem',
                borderRadius: '0.75rem',
                backgroundColor: '#ffffff',
                color: '#1d4ed8',
                border: 'none',
                fontSize: '0.92rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.55rem',
                boxShadow: '0 4px 15px rgba(0,0,0,0.15)'
              }}
            >
              <span>Buat Link Katalog Saya</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 8: TABLET FOOTER
          ========================================================================= */}
      <footer style={{
        borderTop: '1px solid #e2e8f0',
        padding: isMiniTablet ? '1.75rem 1.25rem' : '2.25rem 1.5rem',
        backgroundColor: '#ffffff',
        marginTop: 'auto'
      }}>
        <div style={{
          maxWidth: 'var(--tablet-container-max, 960px)',
          margin: '0 auto',
          display: 'flex',
          flexDirection: isMiniTablet ? 'column' : 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            {dynamicLightLogo ? (
              <img
                src={dynamicLightLogo}
                alt={identity.brandName}
                width={135}
                height={28}
                loading="lazy"
                decoding="async"
                style={{ height: '28px', width: 'auto', maxWidth: '135px', objectFit: 'contain', display: 'block' }}
              />
            ) : (
              <>
                <div style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '6px',
                  backgroundColor: '#2563eb',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#ffffff'
                }}>
                  <StoreIcon size={16} />
                </div>
                <span style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>{identity.brandName}</span>
              </>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', marginLeft: '0.35rem' }}>
              <span style={{ color: '#475569', fontSize: '0.8rem', fontWeight: 600 }}>
                {identity.copyrightText}
              </span>
              {(identity.companyName || identity.companyAddress) && (
                <span style={{ color: '#64748b', fontSize: '0.73rem' }}>
                  {[identity.companyName, identity.companyAddress].filter(Boolean).join(' • ')}
                </span>
              )}
            </div>
          </div>

          <nav aria-label="Tautan Footer Platform" style={{ display: 'flex', gap: '0.75rem 1.05rem', alignItems: 'center', flexWrap: 'wrap', justifyContent: isMiniTablet ? 'center' : 'flex-end', fontSize: '0.8rem', color: '#64748b' }}>
            {[
              { href: '/tentang-kami', label: 'Tentang Kami' },
              { href: '/kontak', label: 'Kontak' },
              { href: '/bantuan', label: 'Pusat Bantuan' },
              { href: '/terms', label: 'Syarat & Ketentuan' },
              { href: '/privacy', label: 'Kebijakan Privasi' },
              { href: '/acceptable-use', label: 'Ketentuan Penggunaan' },
            ].map((item, idx) => (
              <React.Fragment key={item.href}>
                {idx > 0 && <span aria-hidden="true">&bull;</span>}
                <a
                  href={item.href}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    window.history.pushState({}, '', item.href);
                    window.dispatchEvent(new PopStateEvent('popstate'));
                    window.scrollTo({ top: 0, behavior: 'auto' });
                  }}
                  style={{
                    color: '#475569',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minWidth: '44px',
                    minHeight: '44px',
                  }}
                >
                  {item.label}
                </a>
              </React.Fragment>
            ))}
            <CookiePreferences />
          </nav>
        </div>
      </footer>
    </div>
  );
};

export default TabletPublicLanding;
