import { ShieldCheck, Lock, MessageCircle, Heart, Truck, Sparkles, Star, Compass, Globe, ExternalLink, ChevronUp, ChevronDown, MapPin, Calendar, Download, Package, FileCheck, Sprout, ChevronLeft, ChevronRight, Trash2, Smartphone, CheckCircle2, Plus, Share2, Check, Copy, QrCode, Clock, AlertCircle } from 'lucide-react';
import React, { useState, useMemo, useEffect } from 'react';
import { isNonEmptyValue, extractSocialHandle, type PaginationProps, parseWAContacts, formatPhoneNumber, type WAContactItem, parseOperationalHours, getOperationalStatus, type DaySchedule, INDO_DAYS_LIST, DEFAULT_OPERATIONAL_HOURS, type OperationalHoursData } from '../../utils/mobileAppConstants';
import { FormattedText } from '../FormattedText';
import { checkUrlSecurity } from '../../utils/urlSecurity';
import { resolveCatalogShareUrl, copyCatalogShareUrl, getInternalStoreQRUrl, downloadInternalQrAsPng } from '../../../../shared/custom-domain/catalogShare';
import { UnifiedShareModal } from '../../../../shared/share/UnifiedShareModal';
import { MobileCustomSelect } from '../MobileCustomSelect';

export const renderAboutIcon = (key: string, size = 20, color = 'var(--primary)') => {
  switch (key) {
    case 'shield': return <ShieldCheck size={size} style={{ color }} />;
    case 'lock': return <Lock size={size} style={{ color }} />;
    case 'message': return <MessageCircle size={size} style={{ color }} />;
    case 'heart': return <Heart size={size} style={{ color }} />;
    case 'truck': return <Truck size={size} style={{ color }} />;
    case 'sparkles': return <Sparkles size={size} style={{ color }} />;
    case 'star': return <Star size={size} style={{ color }} />;
    case 'compass': return <Compass size={size} style={{ color }} />;
    default: return <Compass size={size} style={{ color }} />;
  }
};

export const renderSocialIcon = (platform: string, size = 18, color = 'currentColor') => {
  switch (platform) {
    case 'Instagram':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
        </svg>
      );
    case 'Facebook':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
        </svg>
      );
    case 'TikTok':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
        </svg>
      );
    case 'Youtube':
    case 'YouTube':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22.54 6.42a2.78 2.78 0 0 0-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46a2.78 2.78 0 0 0-1.95 1.96A29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58 2.78 2.78 0 0 0 1.95 1.96C5.12 20 12 20 12 20s6.88 0 8.59-.46a2.78 2.78 0 0 0 1.95-1.96A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58z" />
          <polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02" />
        </svg>
      );
    case 'Twitter':
    case 'X':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
        </svg>
      );
    case 'LinkedIn':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
          <rect x="2" y="9" width="4" height="12" />
          <circle cx="4" cy="4" r="2" />
        </svg>
      );
    case 'Telegram':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="22" y1="2" x2="11" y2="13" />
          <polygon points="22 2 15 22 11 13 2 9 22 2" />
        </svg>
      );
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      );
  }
};

export function OfficialWebsiteCard({ url }: { url?: string | null }) {
  if (!url || !url.trim()) return null;

  const formattedUrl = url.trim().startsWith('http://') || url.trim().startsWith('https://')
    ? url.trim()
    : `https://${url.trim()}`;

  const displayDomain = url.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');

  return (
    <div style={{
      borderRadius: '0.85rem',
      border: '1px solid var(--border-light)',
      backgroundColor: 'var(--bg-card)',
      overflow: 'hidden',
      transition: 'all 0.25s ease',
      boxShadow: '0 6px 20px rgba(0,0,0,0.06)',
      padding: '0.85rem 1rem',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '0.75rem'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0, flex: 1 }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '32px',
          height: '32px',
          borderRadius: '50%',
          backgroundColor: 'var(--primary-glow)',
          color: 'var(--primary)',
          flexShrink: 0,
          border: '1px solid var(--border-light)'
        }}>
          <Globe size={16} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.08rem', minWidth: 0, flex: 1 }}>
          <span style={{ fontSize: '0.65rem', color: 'var(--primary)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
            Website Resmi
          </span>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-primary)', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {displayDomain}
          </span>
        </div>
      </div>

      <a
        href={formattedUrl}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.3rem',
          padding: '0.35rem 0.75rem',
          borderRadius: '0.5rem',
          fontSize: '0.72rem',
          fontWeight: 800,
          backgroundColor: 'var(--primary-glow)',
          color: 'var(--primary)',
          border: '1px solid var(--border-light)',
          textDecoration: 'none',
          cursor: 'pointer',
          transition: 'all 0.2s ease',
          flexShrink: 0,
          boxShadow: '0 2px 6px rgba(0,0,0,0.04)'
        }}
      >
        <span>Kunjungi</span>
        <ExternalLink size={12} />
      </a>
    </div>
  );
}

export const ProductDescriptionView: React.FC<{ description?: string; isMobile?: boolean; title?: string }> = ({ description, isMobile = true, title }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!isNonEmptyValue(description)) return null;

  const cleanDesc = description!.trim();
  const isLong = cleanDesc.length > 180 || cleanDesc.split('\n').length > 3;

  return (
    <div style={{
      padding: isMobile ? '1rem' : '1.25rem 0',
      borderBottom: '1px solid var(--border-light)',
      marginBottom: isMobile ? 0 : '1.5rem'
    }}>
      <h3 style={{
        fontSize: isMobile ? '0.95rem' : '1.05rem',
        fontWeight: 700,
        color: 'var(--text-primary)',
        marginBottom: '0.65rem',
        letterSpacing: '-0.01em'
      }}>
        {title || 'Deskripsi'}
      </h3>

      <div style={{
        position: 'relative',
        lineHeight: isMobile ? '1.6' : '1.7',
        fontSize: isMobile ? '0.86rem' : '0.925rem',
        color: 'var(--text-secondary)'
      }}>
        <div style={{
          display: (!isExpanded && isLong) ? '-webkit-box' : 'block',
          WebkitLineClamp: (!isExpanded && isLong) ? (isMobile ? 3 : 4) : undefined,
          WebkitBoxOrient: 'vertical',
          overflow: (!isExpanded && isLong) ? 'hidden' : 'visible',
          textOverflow: 'ellipsis'
        }}>
          <FormattedText
            text={cleanDesc}
            style={{
              fontSize: 'inherit',
              color: 'inherit',
              lineHeight: 'inherit'
            }}
          />
        </div>
      </div>

      {isLong && (
        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            color: 'var(--primary)',
            fontSize: isMobile ? '0.82rem' : '0.86rem',
            fontWeight: 700,
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            padding: '0.5rem 0 0.1rem',
            marginTop: '0.2rem'
          }}
        >
          <span>{isExpanded ? 'Sembunyikan' : 'Lihat Selengkapnya'}</span>
          {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>
      )}
    </div>
  );
};

export const ProductImportantInfoSection: React.FC<{ item: any; isMobile?: boolean }> = ({ item, isMobile = true }) => {
  const pType = item?.product_type || 'fauna';
  const [isExpanded, setIsExpanded] = useState(false);

  const infoItems = useMemo(() => {
    if (!item) return [];
    const list: {
      id: string;
      label: string;
      fullTitle: string;
      icon: any;
      content: string;
    }[] = [];

    // 1. Ketentuan Pengiriman / SOP / Akses File / Ketentuan Layanan / Akses & Survey Properti / Packing Tanaman
    const shippingTerms = (item.detailed_info?.shipping_terms || '').trim();
    if (isNonEmptyValue(shippingTerms) || pType === 'digital' || pType === 'service' || pType === 'property' || pType === 'food' || pType === 'plant') {
      let label = 'Ketentuan Pengiriman';
      let fullTitle = 'Ketentuan Pengiriman & Logistik';
      let icon = Truck;
      let content = shippingTerms;

      if (pType === 'property') {
        label = 'Akses & Survey';
        fullTitle = 'Akses & Ketentuan Booking / Survey Lokasi';
        icon = MapPin;
        if (!content) {
          content = 'Jadwal kunjungan dan survey unit dapat dikoordinasikan langsung bersama agen/pemilik melalui kontak WhatsApp yang tersedia.';
        }
      } else if (pType === 'fauna') {
        label = 'Pengiriman Hewan';
        fullTitle = 'Pengiriman & Garansi Live Arrival';
        icon = Truck;
      } else if (pType === 'plant') {
        label = 'Pengiriman Tanaman';
        fullTitle = 'Pengiriman & Packing Tanaman Hidup';
        icon = Truck;
        if (!content) {
          content = 'Tanaman dikemas rapi dan aman dengan pengaman akar serta media tanam. Disarankan menggunakan kurir instan/sameday atau ekspedisi kilat untuk menjaga kesegaran tanaman.';
        }
      } else if (pType === 'service') {
        label = 'Area & Ketentuan';
        fullTitle = 'Area Layanan & Ketentuan Reservasi';
        icon = Calendar;
        if (!content) {
          content = 'Layanan pengerjaan dilaksanakan sesuai dengan jadwal reservasi dan jangkauan wilayah operasional yang disepakati.';
        }
      } else if (pType === 'digital') {
        label = 'Akses File';
        fullTitle = 'Pengiriman & Panduan Akses File';
        icon = Download;
        if (!content) {
          content = 'Tautan unduhan berkas digital akan langsung aktif atau dikirimkan secara instan setelah pesanan berhasil terverifikasi.';
        }
      } else if (pType === 'food') {
        label = 'Pengiriman & Kemasan';
        fullTitle = 'Pengiriman & Ketentuan Kemasan (F&B)';
        icon = Truck;
        if (!content) {
          content = 'Pesanan dikemas rapi dan higienis dengan kemasan food-grade. Untuk pengiriman instan/sameday menggunakan kurir Gojek/Grab/Maxim, dan untuk produk frozen/tahan lama menggunakan ekspedisi khusus / Next Day.';
        }
      } else if (pType === 'physical') {
        label = 'Pengiriman';
        fullTitle = 'Ketentuan Pengiriman & Ekspedisi';
        icon = Package;
      }

      list.push({ id: 'shipping_terms', label, fullTitle, icon, content });
    }

    // 2. Garansi / Kebijakan Toko / Lisensi / DOA / Legalitas Dokumen Properti / Garansi Segar Tanaman
    const warrantyInfo = (item.detailed_info?.warranty_info || '').trim();
    const hasWarranty = pType !== 'service' && (isNonEmptyValue(warrantyInfo) || (pType === 'digital' && isNonEmptyValue(item.attributes?.license_type)) || pType === 'property' || pType === 'plant');
    if (hasWarranty) {
      let label = 'Kebijakan Garansi';
      let fullTitle = 'Kebijakan Garansi & Klaim';
      let icon = ShieldCheck;
      let content = warrantyInfo;

      if (pType === 'property') {
        label = 'Legalitas Dokumen';
        fullTitle = 'Legalitas & Kelengkapan Dokumen';
        icon = FileCheck;
        if (!content) {
          content = 'Legalitas properti dan keabsahan berkas (Sertifikat SHM/HGB, IMB/PBG, PBB) siap diverifikasi bersama notaris/PPAT yang ditunjuk.';
        }
      } else if (pType === 'fauna') {
        label = 'Garansi D.O.A';
        fullTitle = 'Ketentuan Garansi D.O.A (Dead On Arrival)';
        icon = Heart;
      } else if (pType === 'plant') {
        label = 'Garansi Segar';
        fullTitle = 'Jaminan Kesegaran & Garansi Tiba Aman';
        icon = Sprout;
        if (!content) {
          content = 'Garansi tanaman hidup dan segar sampai tujuan. Klaim penggantian bibit berlaku dengan menyertakan video unboxing utuh tanpa jeda maksimal 2 jam setelah paket diterima.';
        }
      } else if (pType === 'digital') {
        label = 'Lisensi & Hak Cipta';
        fullTitle = 'Ketentuan Lisensi & Hak Cipta';
        icon = FileCheck;
        if (!content) {
          content = `Item digital ini dilindungi oleh hak cipta dan diberikan dengan ketentuan **${item.attributes?.license_type || 'Lisensi Standar'}**.\n\n- Penggunaan hak akses disesuaikan dengan izin lisensi yang dipilih.\n- Dilarang keras membagikan ulang, menjual kembali, atau mendistribusikan berkas tanpa izin pemilik hak cipta.`;
        }
      } else if (pType === 'food') {
        label = 'Jaminan Simpan';
        fullTitle = 'Petunjuk Penyimpanan & Jaminan Kesegaran';
        icon = ShieldCheck;
      }

      list.push({ id: 'warranty_info', label, fullTitle, icon, content });
    }

    return list;
  }, [item, pType]);

  const [activeTabId, setActiveTabId] = useState<string>('');

  useEffect(() => {
    if (infoItems.length > 0 && !infoItems.some(it => it.id === activeTabId)) {
      setActiveTabId(infoItems[0].id);
    }
  }, [infoItems, activeTabId]);

  const currentItem = infoItems.find(it => it.id === activeTabId) || infoItems[0];
  const hasMultiple = infoItems.length > 1;

  // Clean redundant leading markdown header that matches or duplicates the card title
  const cleanContent = useMemo(() => {
    if (!currentItem?.content) return '';
    let text = currentItem.content.trim();
    const lines = text.split('\n');
    if (lines.length > 0 && /^#{1,4}\s+/.test(lines[0])) {
      const headingRaw = lines[0].replace(/^#{1,4}\s+/, '').trim().toLowerCase();
      const titleLower = (currentItem.fullTitle || '').toLowerCase();
      const labelLower = (currentItem.label || '').toLowerCase();
      if (
        titleLower.includes(headingRaw) ||
        headingRaw.includes(titleLower) ||
        headingRaw.includes(labelLower) ||
        headingRaw.includes('prosedur') ||
        headingRaw.includes('reservasi') ||
        headingRaw.includes('layanan') ||
        headingRaw.includes('ketentuan') ||
        headingRaw.includes('panduan') ||
        headingRaw.includes('jaminan') ||
        headingRaw.includes('standar') ||
        headingRaw.includes('syarat') ||
        headingRaw.includes('garansi') ||
        headingRaw.includes('pengiriman')
      ) {
        text = lines.slice(1).join('\n').trim();
      }
    }
    return text;
  }, [currentItem]);

  // Ensure all hooks are executed unconditionally before returning null
  if (!item || infoItems.length === 0) return null;

  const isLong = cleanContent.length > 200 || cleanContent.split('\n').length > 3;

  return (
    <div style={{
      padding: isMobile ? '1rem' : '1.25rem 0',
      borderBottom: '1px solid var(--border-light)',
      marginBottom: isMobile ? 0 : '1.5rem'
    }}>
      {/* Section Title */}
      <h3 style={{
        fontSize: isMobile ? '0.95rem' : '1.05rem',
        fontWeight: 700,
        color: 'var(--text-primary)',
        marginBottom: '0.65rem',
        letterSpacing: '-0.01em'
      }}>
        {hasMultiple ? 'Ketentuan & Garansi' : currentItem.fullTitle}
      </h3>

      {/* Tabs Pill Switcher (only rendered if 2+ tabs) */}
      {hasMultiple && (
        <div style={{
          display: 'flex',
          gap: '0.45rem',
          overflowX: 'auto',
          paddingBottom: '0.4rem',
          marginBottom: '0.75rem',
          scrollbarWidth: 'none'
        }}>
          {infoItems.map(info => {
            const IconComp = info.icon;
            const isActive = info.id === currentItem.id;
            return (
              <button
                key={info.id}
                type="button"
                onClick={() => {
                  setActiveTabId(info.id);
                  setIsExpanded(false);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: isMobile ? '0.38rem 0.85rem' : '0.42rem 0.95rem',
                  borderRadius: '0.5rem',
                  fontSize: isMobile ? '0.78rem' : '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.15s ease',
                  backgroundColor: isActive ? 'var(--primary)' : 'rgba(255, 255, 255, 0.03)',
                  color: isActive ? '#ffffff' : 'var(--text-secondary)',
                  border: isActive ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                  boxShadow: isActive ? '0 2px 8px rgba(var(--primary-rgb), 0.2)' : 'none',
                  flexShrink: 0
                }}
              >
                <IconComp size={13} style={{ color: isActive ? '#ffffff' : 'var(--primary)' }} />
                <span>{info.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Clean Container (matching Spesifikasi & Deskripsi styling) */}
      <div style={{
        backgroundColor: 'rgba(255, 255, 255, 0.02)',
        border: '1px solid var(--border-light)',
        borderRadius: '0.75rem',
        padding: isMobile ? '0.85rem 1rem' : '0.9rem 1.25rem'
      }}>
        <div style={{
          position: 'relative',
          lineHeight: '1.65',
          fontSize: isMobile ? '0.82rem' : '0.88rem',
          color: 'var(--text-secondary)'
        }}>
          <div style={{
            display: (!isExpanded && isLong) ? '-webkit-box' : 'block',
            WebkitLineClamp: (!isExpanded && isLong) ? (isMobile ? 3 : 4) : undefined,
            WebkitBoxOrient: 'vertical',
            overflow: (!isExpanded && isLong) ? 'hidden' : 'visible',
            textOverflow: 'ellipsis'
          }}>
            <FormattedText
              text={cleanContent}
              style={{
                fontSize: 'inherit',
                color: 'inherit',
                lineHeight: 'inherit'
              }}
            />
          </div>
        </div>

        {isLong && (
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              color: 'var(--primary)',
              fontSize: isMobile ? '0.78rem' : '0.84rem',
              fontWeight: 700,
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              padding: '0.45rem 0 0.1rem',
              marginTop: '0.2rem',
              transition: 'color 0.2s ease'
            }}
          >
            <span>{isExpanded ? 'Sembunyikan' : 'Lihat Selengkapnya'}</span>
            {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        )}
      </div>
    </div>
  );
};

export function SocialMediaSection({
  rawSocialLinks,
  onSafeRedirect
}: {
  rawSocialLinks?: string | any[] | null;
  onSafeRedirect?: (rawUrl?: string, e?: React.MouseEvent) => void;
}) {
  const validLinks = useMemo(() => {
    if (!rawSocialLinks) return [];
    let parsed: any[] = [];
    if (typeof rawSocialLinks === 'string') {
      try {
        parsed = JSON.parse(rawSocialLinks);
      } catch (e) {
        parsed = [];
      }
    } else if (Array.isArray(rawSocialLinks)) {
      parsed = rawSocialLinks;
    }
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item: any) => item && item.platform && item.url && item.url.trim() !== '');
  }, [rawSocialLinks]);

  if (validLinks.length === 0) return null;

  return (
    <div style={{ marginTop: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'center', margin: '0.4rem 0 0.15rem 0' }}>
        <span style={{ height: '1px', flex: 1, backgroundColor: 'var(--border-light)' }}></span>
        <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Saluran Media Sosial Resmi</span>
        <span style={{ height: '1px', flex: 1, backgroundColor: 'var(--border-light)' }}></span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
        {validLinks.map((link: any, idx: number) => {
          const handle = extractSocialHandle(link.url, link.platform, link.label);
          const hasHandle = handle && handle !== link.platform;
          const rawUrl = String(link.url || '').trim();
          const candidateUrl = (rawUrl.startsWith('http://') || rawUrl.startsWith('https://') || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawUrl))
            ? rawUrl
            : `https://${rawUrl}`;
          const urlSec = checkUrlSecurity(candidateUrl);
          if (!urlSec.isSafe) {
            return null;
          }

          return (
            <a
              key={idx}
              href={urlSec.isSafe ? urlSec.sanitizedUrl : '#'}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                if (onSafeRedirect) {
                  onSafeRedirect(urlSec.sanitizedUrl, e);
                } else if (!urlSec.isSafe) {
                  e.preventDefault();
                }
              }}
              className="glass-panel"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.75rem 0.95rem',
                borderRadius: '0.75rem',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-light)',
                textDecoration: 'none',
                transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                boxShadow: '0 4px 12px rgba(0,0,0,0.04)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0, flex: 1 }}>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--primary-glow)',
                  color: 'var(--primary)',
                  border: '1px solid var(--border-light)',
                  flexShrink: 0
                }}>
                  {renderSocialIcon(link.platform, 18, 'var(--primary)')}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.25 }}>
                    {link.platform}
                  </span>
                  <span style={{
                    fontSize: '0.72rem',
                    color: hasHandle ? 'var(--primary)' : 'var(--text-secondary)',
                    fontWeight: hasHandle ? 700 : 500,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    marginTop: '0.1rem'
                  }}>
                    {hasHandle ? handle : 'Kunjungi Profil Resmi'}
                  </span>
                </div>
              </div>

              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem',
                fontSize: '0.72rem',
                fontWeight: 800,
                color: 'var(--primary)',
                backgroundColor: 'var(--primary-glow)',
                padding: '0.35rem 0.65rem',
                borderRadius: '0.5rem',
                border: '1px solid var(--border-light)',
                flexShrink: 0
              }}>
                <span>Buka</span>
                <ExternalLink size={12} />
              </div>
            </a>
          );
        })}
      </div>
    </div>
  );
}

export const Pagination: React.FC<PaginationProps> = ({ currentPage, totalPages, onPageChange }) => {
  if (totalPages <= 1) return null

  const pages = []
  for (let i = 1; i <= totalPages; i++) {
    pages.push(i)
  }

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.35rem', marginTop: '1.25rem', marginBottom: '0.5rem' }}>
      <button
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        style={{
          background: 'var(--border-light)',
          border: 'none',
          borderRadius: '0.35rem',
          width: '28px',
          height: '28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: currentPage === 1 ? 'var(--text-muted)' : 'var(--text-primary)',
          cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
          opacity: currentPage === 1 ? 0.4 : 1,
          transition: 'var(--transition-smooth)'
        }}
      >
        <ChevronLeft size={14} />
      </button>

      {pages.map(page => (
        <button
          key={page}
          onClick={() => onPageChange(page)}
          style={{
            border: page === currentPage ? '1px solid var(--primary)' : 'none',
            borderRadius: '0.35rem',
            width: '28px',
            height: '28px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: page === currentPage ? 'var(--primary)' : 'var(--border-light)',
            color: page === currentPage ? '#000000' : 'var(--text-primary)',
            fontWeight: page === currentPage ? '800' : '500',
            fontSize: '0.75rem',
            cursor: 'pointer',
            boxShadow: page === currentPage ? '0 0 8px rgba(16, 185, 129, 0.25)' : 'none',
            transition: 'var(--transition-smooth)'
          }}
        >
          {page}
        </button>
      ))}

      <button
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        style={{
          background: 'var(--border-light)',
          border: 'none',
          borderRadius: '0.35rem',
          width: '28px',
          height: '28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: currentPage === totalPages ? 'var(--text-muted)' : 'var(--text-primary)',
          cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
          opacity: currentPage === totalPages ? 0.4 : 1,
          transition: 'var(--transition-smooth)'
        }}
      >
        <ChevronRight size={14} />
      </button>
    </div>
  )
}

export function WhatsAppContactsCard({ rawWhatsappNumber }: { rawWhatsappNumber: string | null | undefined }) {
  const contacts = useMemo(() => parseWAContacts(rawWhatsappNumber), [rawWhatsappNumber]);

  if (contacts.length === 0) return null;

  if (contacts.length === 1) {
    const c = contacts[0];
    const cleanNum = c.number.replace(/\D/g, '');
    return (
      <a
        href={`https://wa.me/${cleanNum}`}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.85rem',
          padding: '0.85rem 1rem',
          borderRadius: '0.75rem',
          border: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-card)',
          textDecoration: 'none',
          transition: 'var(--transition-smooth)',
          boxShadow: '0 4px 15px rgba(0,0,0,0.06)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '50%', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', flexShrink: 0, border: '1px solid var(--border-light)' }}>
          <MessageCircle size={18} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem', flex: 1, textAlign: 'left', minWidth: 0 }}>
          <span style={{ fontSize: '0.65rem', color: 'var(--primary)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.03em' }}>{c.label || 'WhatsApp Official'}</span>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-primary)', fontWeight: 800 }}>
            {formatPhoneNumber(c.number)}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', backgroundColor: 'var(--primary)', color: '#ffffff', padding: '0.38rem 0.75rem', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 800, boxShadow: '0 2px 6px var(--primary-glow)', flexShrink: 0 }}>
          <span>Chat</span>
          <ChevronRight size={13} />
        </div>
      </a>
    );
  }

  return (
    <div style={{
      borderRadius: '0.85rem',
      border: '1px solid var(--border-light)',
      backgroundColor: 'var(--bg-card)',
      padding: '1rem',
      boxShadow: '0 6px 20px rgba(0,0,0,0.06)',
      display: 'flex',
      flexDirection: 'column',
      gap: '0.8rem'
    }}>
      {/* Executive Header */}
      <div style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '50%', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', border: '1px solid var(--border-light)', flexShrink: 0 }}>
            <MessageCircle size={17} />
          </div>
          <div>
            <h4 style={{ margin: 0, fontSize: '0.85rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.2 }}>
              Kontak WhatsApp Official
            </h4>
            <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.68rem', color: 'var(--text-secondary)', lineHeight: 1.3 }}>
              Layanan Customer Service Resmi
            </p>
          </div>
        </div>
      </div>

      {/* Contacts List Grid */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
        {contacts.map((c, idx) => {
          const cleanNum = c.number.replace(/\D/g, '');
          return (
            <a
              key={idx}
              href={`https://wa.me/${cleanNum}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.65rem',
                padding: '0.7rem 0.85rem',
                borderRadius: '0.6rem',
                backgroundColor: 'var(--bg-card-hover)',
                border: '1px solid var(--border-light)',
                textDecoration: 'none',
                transition: 'all 0.2s ease',
                boxShadow: '0 2px 6px rgba(0,0,0,0.02)'
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.12rem', minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: 'var(--primary)', boxShadow: '0 0 5px var(--primary)' }} />
                  <span style={{ fontSize: '0.68rem', color: 'var(--primary)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                    {c.label || `CS ${idx + 1}`}
                  </span>
                </div>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-primary)', fontWeight: 800 }}>
                  {formatPhoneNumber(c.number)}
                </span>
              </div>

              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.25rem',
                backgroundColor: 'var(--primary)',
                color: '#ffffff',
                padding: '0.35rem 0.75rem',
                borderRadius: '0.5rem',
                fontSize: '0.74rem',
                fontWeight: 800,
                boxShadow: '0 2px 6px var(--primary-glow)',
                flexShrink: 0
              }}>
                <span>Chat</span>
                <ChevronRight size={12} />
              </div>
            </a>
          );
        })}
      </div>
    </div>
  );
}

export function WhatsAppContactsManager({
  value,
  onChange
}: {
  value: string;
  onChange: (newVal: string) => void;
}) {
  const [localContacts, setLocalContacts] = useState<WAContactItem[]>(() => parseWAContacts(value));

  useEffect(() => {
    const parsed = parseWAContacts(value);
    if (JSON.stringify(parsed) !== JSON.stringify(localContacts)) {
      setLocalContacts(parsed);
    }
  }, [value]);

  const updateAll = (newList: WAContactItem[]) => {
    setLocalContacts(newList);
    onChange(JSON.stringify(newList));
  };

  const handleAdd = () => {
    const nextIdx = localContacts.length + 1;
    const newId = `wa_${Date.now()}`;
    const isFirst = localContacts.length === 0;
    const newList = [
      ...localContacts,
      {
        id: newId,
        label: `CS ${nextIdx} • Penjualan`,
        number: '',
        is_default: isFirst,
        use_for_storefront: isFirst
      }
    ];
    updateAll(newList);
  };

  const handleSetStorefront = (targetId: string) => {
    const newList = localContacts.map(c => ({
      ...c,
      use_for_storefront: c.id === targetId,
      is_default: c.id === targetId
    }));
    updateAll(newList);
  };

  const handleItemChange = (index: number, field: 'label' | 'number', val: string) => {
    const newList = localContacts.map((c, idx) => {
      if (idx === index) {
        return { ...c, [field]: val };
      }
      return c;
    });
    updateAll(newList);
  };

  const handleDelete = (index: number) => {
    if (localContacts.length <= 1) {
      updateAll([{ id: 'wa_main', label: 'WhatsApp Utama', number: '', is_default: true, use_for_storefront: true }]);
      return;
    }
    const wasStorefront = localContacts[index]?.use_for_storefront;
    const newList = localContacts.filter((_, idx) => idx !== index);
    if (wasStorefront && newList.length > 0) {
      newList[0].use_for_storefront = true;
      newList[0].is_default = true;
    }
    updateAll(newList);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <label className="form-label" style={{ margin: 0, fontSize: '0.85rem', fontWeight: 800 }}>
            Nomor WhatsApp Official &amp; CS *
          </label>
          <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.1rem' }}>
            Kelola kontak CS resmi &amp; pilih kontak utama untuk etalase depan.
          </span>
        </div>
        <span style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--primary)', backgroundColor: 'var(--primary-glow)', padding: '0.2rem 0.55rem', borderRadius: '16px', border: '1px solid var(--border-light)', flexShrink: 0 }}>
          {localContacts.length} Kontak WA
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        {localContacts.map((c, idx) => (
          <div
            key={c.id || idx}
            style={{
              padding: '0.85rem',
              borderRadius: '0.75rem',
              border: c.use_for_storefront ? '1px solid var(--primary)' : '1px solid var(--border-light)',
              backgroundColor: c.use_for_storefront ? 'var(--primary-glow)' : 'var(--bg-card-hover)',
              boxShadow: c.use_for_storefront ? '0 3px 12px var(--primary-glow)' : '0 2px 8px rgba(0,0,0,0.05)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
              transition: 'all 0.2s ease'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-light)', paddingBottom: '0.4rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: c.use_for_storefront ? 'var(--primary)' : 'var(--text-muted)' }} />
                <span style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  Kontak CS #{idx + 1}
                </span>
                {c.use_for_storefront && (
                  <span style={{
                    fontSize: '0.62rem',
                    fontWeight: 800,
                    padding: '0.1rem 0.4rem',
                    borderRadius: '4px',
                    backgroundColor: 'var(--primary)',
                    color: '#ffffff'
                  }}>
                    UTAMA ETALASE
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleDelete(idx)}
                style={{
                  background: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.25)',
                  color: '#ef4444',
                  borderRadius: '0.45rem',
                  padding: '0.25rem 0.55rem',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem'
                }}
                title="Hapus kontak ini"
              >
                <Trash2 size={12} />
                <span>Hapus</span>
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              <div>
                <label style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', fontWeight: 700, display: 'block', marginBottom: '0.2rem' }}>
                  Label CS (Misal: CS Penjualan / CS 2)
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="CS 1 • Penjualan"
                  value={c.label}
                  onChange={(e) => handleItemChange(idx, 'label', e.target.value)}
                  style={{ padding: '0.45rem 0.65rem', fontSize: '0.8rem' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', fontWeight: 700, display: 'block', marginBottom: '0.2rem' }}>
                  Nomor WA (Contoh: 628123456789)
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="628123456789"
                  value={c.number}
                  onChange={(e) => handleItemChange(idx, 'number', e.target.value)}
                  style={{ padding: '0.45rem 0.65rem', fontSize: '0.8rem' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem', paddingTop: '0.15rem' }}>
              {c.number.trim() ? (
                <div style={{ fontSize: '0.7rem', color: 'var(--primary)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem', backgroundColor: 'var(--bg-deep)', padding: '0.25rem 0.55rem', borderRadius: '0.35rem', border: '1px solid var(--border-light)', width: 'fit-content' }}>
                  <Smartphone size={12} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                  <span>Publik:</span>
                  <strong>{formatPhoneNumber(c.number)}</strong>
                </div>
              ) : <div />}

              <button
                type="button"
                onClick={() => handleSetStorefront(c.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.3rem 0.65rem',
                  borderRadius: '999px',
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  backgroundColor: c.use_for_storefront ? 'var(--primary)' : 'var(--bg-deep)',
                  color: c.use_for_storefront ? '#ffffff' : 'var(--text-secondary)',
                  border: c.use_for_storefront ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                  boxShadow: c.use_for_storefront ? '0 2px 6px var(--primary-glow)' : 'none',
                  transition: 'all 0.15s ease'
                }}
              >
                <CheckCircle2 size={12} style={{ opacity: c.use_for_storefront ? 1 : 0.4 }} />
                <span>{c.use_for_storefront ? 'Utama Etalase' : 'Jadikan Utama'}</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        className="btn-secondary"
        onClick={handleAdd}
        style={{
          padding: '0.6rem 1rem',
          fontSize: '0.78rem',
          fontWeight: 800,
          borderRadius: '0.55rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.4rem',
          cursor: 'pointer',
          border: '1px dashed var(--primary)',
          color: 'var(--primary)',
          backgroundColor: 'var(--primary-glow)',
          width: '100%',
          marginTop: '0.2rem'
        }}
      >
        <Plus size={15} />
        <span>Tambah Nomor WhatsApp CS Baru</span>
      </button>
    </div>
  );
}

export function ShareCatalogCard({
  storeSlug,
  storeTitle: _storeTitle,
  customDomain,
  customDomainStatus,
  onOpenQRCode,
  onToast
}: {
  storeSlug: string;
  storeTitle?: string;
  customDomain?: string | null;
  customDomainStatus?: string;
  onOpenQRCode: () => void;
  onToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const [copied, setCopied] = useState(false);

  const fullUrl = useMemo(
    () => resolveCatalogShareUrl(storeSlug, customDomain, customDomainStatus),
    [storeSlug, customDomain, customDomainStatus]
  );

  const handleCopy = async () => {
    if (!fullUrl) {
      if (onToast) onToast('Tautan katalog belum tersedia', 'error');
      return;
    }
    const ok = await copyCatalogShareUrl(fullUrl);
    if (ok) {
      setCopied(true);
      if (onToast) onToast('Tautan katalog disalin', 'success');
      setTimeout(() => setCopied(false), 3000);
    } else if (onToast) {
      onToast('Gagal menyalin link katalog.', 'error');
    }
  };

  return (
    <div className="glass-panel" style={{ padding: '1.15rem', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '0.75rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
        <div style={{ backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', borderRadius: '0.5rem', width: '38px', height: '38px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid var(--border-light)', flexShrink: 0 }}>
          <Share2 size={20} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
            Bagikan Katalog Digital
          </h4>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.1rem' }}>
            Bagikan via link langsung atau tampilkan QR Code katalog Anda
          </span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
        <button
          type="button"
          onClick={handleCopy}
          className="btn-secondary"
          style={{ minHeight: '44px', padding: '0.55rem 0.6rem', fontSize: '0.76rem', fontWeight: 700, borderRadius: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', cursor: 'pointer' }}
        >
          {copied ? <Check size={14} style={{ color: '#10b981' }} /> : <Copy size={14} />}
          <span>{copied ? 'Link Tersalin!' : 'Salin Link'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenQRCode}
          className="btn-primary"
          style={{ minHeight: '44px', padding: '0.55rem 0.6rem', fontSize: '0.76rem', fontWeight: 800, borderRadius: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', cursor: 'pointer' }}
        >
          <QrCode size={14} />
          <span>Tampilkan QR Code</span>
        </button>
      </div>
    </div>
  );
}

export function QRCodeMobileSubPage({
  onBack: _onBack,
  storeSlug,
  storeTitle,
  storeLogoUrl,
  storeCoverUrl,
  storeCoverPosition,
  storeSlogan,
  aboutDescription,
  storeTheme,
  themeConfig,
  plan,
  customDomain,
  customDomainStatus,
  onToast
}: {
  onBack: () => void;
  storeSlug: string;
  storeTitle?: string;
  storeLogoUrl?: string;
  storeCoverUrl?: string;
  storeCoverPosition?: string;
  storeSlogan?: string;
  aboutDescription?: string;
  storeTheme?: string;
  themeConfig?: unknown;
  plan?: string;
  customDomain?: string | null;
  customDomainStatus?: string;
  onToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showShareSheet, setShowShareSheet] = useState(false);

  const fullUrl = useMemo(
    () => resolveCatalogShareUrl(storeSlug, customDomain, customDomainStatus),
    [storeSlug, customDomain, customDomainStatus]
  );

  // Tanpa slug tidak ada URL sah (platform menolak slug 'catavor'),
  // jadi QR tidak dibuat sama sekali.
  const qrImageUrl = useMemo(() => getInternalStoreQRUrl(storeSlug), [storeSlug]);

  const handleDownload = async () => {
    if (!qrImageUrl) {
      if (onToast) onToast('Slug belum siap untuk membuat QR', 'error');
      return;
    }
    setDownloading(true);
    try {
      const format = await downloadInternalQrAsPng(qrImageUrl, storeSlug, {
        storeTitle,
        storeSlogan,
        storeLogoUrl,
        shareUrl: fullUrl,
      });
      if (onToast) {
        onToast(
          format === 'png'
            ? 'Kartu QR Code profesional berhasil diunduh (PNG HD)!'
            : 'Gambar QR Code berhasil diunduh (SVG)!',
          'success'
        );
      }
    } catch {
      window.open(qrImageUrl, '_blank', 'noopener,noreferrer');
      if (onToast) onToast('Membuka QR Code di tab baru...', 'info');
    } finally {
      setDownloading(false);
    }
  };

  const handleCopy = async () => {
    if (!fullUrl) {
      if (onToast) onToast('Tautan katalog belum tersedia', 'error');
      return;
    }
    const ok = await copyCatalogShareUrl(fullUrl);
    if (ok) {
      setCopied(true);
      if (onToast) onToast('Tautan katalog disalin', 'success');
      setTimeout(() => setCopied(false), 3000);
    } else if (onToast) {
      onToast('Gagal menyalin link katalog.', 'error');
    }
  };

  const handleShare = () => {
    setShowShareSheet(true);
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '0.25rem 0 1.25rem 0' }}>
      {/* Premium Pass Card */}
      <div
        className="glass-panel"
        style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-light)',
          borderRadius: '1.25rem',
          padding: '1.35rem 1rem',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '1rem',
          boxShadow: '0 10px 30px rgba(0, 0, 0, 0.15)'
        }}
      >
        {/* Store Logo & Title */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '0.3rem' }}>
          {storeLogoUrl ? (
            <img
              src={storeLogoUrl}
              alt={storeTitle}
              style={{ width: '48px', height: '48px', borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--primary)' }}
            />
          ) : (
            <div style={{ backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', borderRadius: '50%', width: '48px', height: '48px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1.2rem', border: '1px solid var(--border-light)' }}>
              {(storeTitle || 'C').charAt(0).toUpperCase()}
            </div>
          )}
          <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0.2rem 0 0 0' }}>
            {storeTitle || 'Katalog Digital'}
          </h3>
          {storeSlogan && (
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.4, maxWidth: '280px' }}>
              {storeSlogan}
            </span>
          )}
        </div>

        {/* QR Code Canvas Frame */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '0.9rem', backgroundColor: '#ffffff', borderRadius: '1rem', boxShadow: '0 8px 24px rgba(0,0,0,0.1)', border: '1px solid var(--border-light)' }}>
          {qrImageUrl ? (
            <img
              src={qrImageUrl}
              alt={`QR Code Katalog ${storeTitle || ''}`}
              style={{ width: '176px', height: '176px', borderRadius: '0.4rem', display: 'block' }}
            />
          ) : (
            <div style={{ width: '176px', height: '176px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: '0.78rem', textAlign: 'center' }}>
              Slug katalog belum tersedia
            </div>
          )}
          <span style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 600, marginTop: '0.5rem', textAlign: 'center' }}>
            Pindai kamera untuk membuka etalase
          </span>
        </div>

        {/* URL Pill Badge */}
        <a
          href={fullUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            fontSize: '0.76rem',
            color: 'var(--primary)',
            fontWeight: 700,
            textDecoration: 'none',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            padding: '0.4rem 0.9rem',
            backgroundColor: 'var(--primary-glow)',
            border: '1px solid var(--border-light)',
            borderRadius: '2rem',
            wordBreak: 'break-all',
            maxWidth: '100%'
          }}
        >
          <span>{fullUrl.replace(/^https?:\/\//, '')}</span>
          <ExternalLink size={12} style={{ flexShrink: 0 }} />
        </a>

        {/* Action Buttons: Full-width Primary CTA + Balanced 2-Column Secondary Row */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', width: '100%', marginTop: '0.15rem' }}>
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="btn-primary"
            style={{
              width: '100%',
              minHeight: '46px',
              padding: '0.7rem 1rem',
              fontSize: '0.84rem',
              fontWeight: 800,
              borderRadius: '0.7rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              cursor: downloading ? 'wait' : 'pointer'
            }}
          >
            <Download size={16} />
            <span>{downloading ? 'Menyiapkan Kartu QR...' : 'Unduh Kartu QR (PNG)'}</span>
          </button>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', width: '100%' }}>
            <button
              type="button"
              onClick={handleCopy}
              className="btn-secondary"
              style={{
                minHeight: '44px',
                padding: '0.65rem 0.75rem',
                fontSize: '0.8rem',
                fontWeight: 700,
                borderRadius: '0.65rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              {copied ? <Check size={15} style={{ color: '#10b981', flexShrink: 0 }} /> : <Copy size={15} style={{ flexShrink: 0 }} />}
              <span>{copied ? 'Tersalin!' : 'Salin Link'}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="btn-secondary"
              style={{
                minHeight: '44px',
                padding: '0.65rem 0.75rem',
                fontSize: '0.8rem',
                fontWeight: 700,
                borderRadius: '0.65rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              <Share2 size={15} style={{ flexShrink: 0 }} />
              <span>Bagikan</span>
            </button>
          </div>
        </div>
      </div>

      <UnifiedShareModal
        isOpen={showShareSheet}
        onClose={() => setShowShareSheet(false)}
        formFactor="mobile"
        store={{
          storeSlug,
          storeTitle,
          storeLogoUrl,
          storeCoverUrl,
          storeCoverPosition,
          storeSlogan,
          aboutDescription,
          storeTheme,
          themeConfig,
          plan,
          customDomain,
          customDomainStatus,
        }}
        target={{ kind: 'store' }}
        onToast={onToast}
      />
    </div>
  );
}

export function OperationalHoursCard({ rawHours }: { rawHours?: string }) {
  const [expanded, setExpanded] = useState(false);
  const data = useMemo(() => parseOperationalHours(rawHours), [rawHours]);
  const statusInfo = useMemo(() => getOperationalStatus(data), [data]);

  const getDaySchedule = (dayName: string): DaySchedule => {
    if (data.mode === 'everyday') return data.everyday || { open: '08:00', close: '21:00', status: 'open' };
    if (data.mode === 'weekdays_weekends') {
      const isWk = dayName === 'Sabtu' || dayName === 'Minggu';
      return isWk ? (data.weekends || { open: '09:00', close: '22:00', status: 'open' }) : (data.weekdays || { open: '08:00', close: '21:00', status: 'open' });
    }
    if (data.mode === 'custom' && data.days && data.days[dayName]) {
      return data.days[dayName];
    }
    return data.everyday || { open: '08:00', close: '21:00', status: 'open' };
  };

  return (
    <div style={{
      borderRadius: '0.85rem',
      border: '1px solid var(--border-light)',
      backgroundColor: 'var(--bg-card)',
      overflow: 'hidden',
      transition: 'all 0.25s ease',
      boxShadow: '0 6px 20px rgba(0,0,0,0.06)',
      display: 'flex',
      flexDirection: 'column'
    }}>
      {/* Top Banner */}
      <div
        onClick={() => setExpanded(!expanded)}
        style={{
          padding: '0.95rem 1rem',
          cursor: 'pointer',
          userSelect: 'none',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
          backgroundColor: expanded ? 'var(--bg-card-hover)' : 'transparent',
          transition: 'background-color 0.2s ease'
        }}
      >
        {/* Header Row: Icon + Title + Status Badge Pinned Top Right */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '50%', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', flexShrink: 0, border: '1px solid var(--border-light)' }}>
              <Clock size={17} />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <h4 style={{ margin: 0, fontSize: '0.85rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.2 }}>
                Jam Operasional
              </h4>
            </div>
          </div>

          <span style={{
            fontSize: '0.68rem',
            fontWeight: 800,
            padding: '0.25rem 0.65rem',
            borderRadius: '20px',
            backgroundColor: statusInfo.badgeBg,
            color: statusInfo.badgeColor,
            border: `1px solid ${statusInfo.badgeBorder}`,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.3rem',
            whiteSpace: 'nowrap',
            flexShrink: 0,
            boxShadow: '0 2px 6px rgba(0,0,0,0.04)'
          }}>
            <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: statusInfo.badgeColor, display: 'inline-block', boxShadow: `0 0 6px ${statusInfo.badgeColor}` }} />
            {statusInfo.badgeText}
          </span>
        </div>

        {/* Schedule Info Box */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.65rem',
          padding: '0.65rem 0.85rem',
          borderRadius: '0.6rem',
          backgroundColor: 'var(--bg-card-hover)',
          border: '1px solid var(--border-light)'
        }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.12rem', minWidth: 0, flex: 1 }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--primary)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
              Hari Ini ({statusInfo.todayName})
            </span>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-primary)', fontWeight: 800 }}>
              {statusInfo.todayScheduleText.split(': ')[1] || statusInfo.todayScheduleText}
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(!expanded);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.3rem',
              padding: '0.35rem 0.75rem',
              borderRadius: '0.5rem',
              fontSize: '0.72rem',
              fontWeight: 800,
              backgroundColor: expanded ? 'var(--primary)' : 'var(--primary-glow)',
              color: expanded ? '#ffffff' : 'var(--primary)',
              border: '1px solid var(--border-light)',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              flexShrink: 0,
              boxShadow: '0 2px 6px rgba(0,0,0,0.04)'
            }}
          >
            <Calendar size={12} style={{ flexShrink: 0 }} />
            <span>{expanded ? 'Tutup' : 'Jadwal 7 Hari'}</span>
            <ChevronDown size={12} style={{ transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.25s ease', flexShrink: 0 }} />
          </button>
        </div>
      </div>

      {/* Expanded Weekly Schedule Table */}
      {expanded && (
        <div style={{
          padding: '0.85rem 1rem 1rem',
          borderTop: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-card-hover)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.5rem',
          animation: 'fadeIn 0.2s ease'
        }}>
          <div style={{ fontSize: '0.68rem', color: 'var(--primary)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Calendar size={12} style={{ color: 'var(--primary)', flexShrink: 0 }} />
            <span>RINCIAN JADWAL MINGGUAN ({data.timezone})</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            {INDO_DAYS_LIST.map((day) => {
              const isToday = day === statusInfo.todayName;
              const daySched = getDaySchedule(day);
              const isClosed = daySched.status === 'closed';

              return (
                <div
                  key={day}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.45rem 0.7rem',
                    borderRadius: '0.5rem',
                    backgroundColor: isToday ? 'var(--primary-glow)' : 'var(--bg-card)',
                    border: isToday ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                    fontSize: '0.75rem',
                    boxShadow: isToday ? '0 2px 6px rgba(0,0,0,0.04)' : 'none',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    {isToday && <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: 'var(--primary)' }} />}
                    <span style={{ color: isToday ? 'var(--primary)' : 'var(--text-primary)', fontWeight: isToday ? 800 : 700 }}>
                      {day}
                    </span>
                  </div>
                  <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.25rem',
                    color: isClosed ? '#ef4444' : (isToday ? 'var(--primary)' : 'var(--text-primary)'),
                    fontWeight: isClosed ? 800 : (isToday ? 800 : 700),
                    fontSize: isClosed ? '0.72rem' : '0.75rem',
                    backgroundColor: isClosed ? 'rgba(239, 68, 68, 0.1)' : 'transparent',
                    padding: isClosed ? '0.1rem 0.45rem' : '0',
                    borderRadius: isClosed ? '9999px' : '0',
                    border: isClosed ? '1px solid rgba(239, 68, 68, 0.25)' : 'none'
                  }}>
                    {isClosed ? (
                      <>
                        <AlertCircle size={10} style={{ flexShrink: 0, color: '#ef4444' }} />
                        <span>TUTUP</span>
                      </>
                    ) : (
                      <>
                        <Clock size={10} style={{ flexShrink: 0, opacity: isToday ? 0.9 : 0.45, color: isToday ? 'var(--primary)' : 'var(--text-secondary)' }} />
                        <span>{`${daySched.open} - ${daySched.close} ${data.timezone}`}</span>
                      </>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function OperationalHoursBuilder({
  value,
  onChange,
  showHours = true,
  onToggleShowHours
}: {
  value: string;
  onChange: (val: string) => void;
  showHours?: boolean;
  onToggleShowHours?: (show: boolean) => void;
}) {
  const parsedData = useMemo(() => parseOperationalHours(value), [value]);

  const [timezone, setTimezone] = useState<string>(parsedData.timezone || 'WIB');

  // Custom 7 Days state
  const [days, setDays] = useState<Record<string, DaySchedule>>(
    parsedData.days || DEFAULT_OPERATIONAL_HOURS.days!
  );

  // Helper to emit JSON updates to parent
  const emitUpdate = (newTz: string, newDays: Record<string, DaySchedule>) => {
    const resultObj: OperationalHoursData = {
      mode: 'custom',
      timezone: newTz,
      days: newDays,
      display_text: `Kustom 7 Hari (${newTz})`
    };
    onChange(JSON.stringify(resultObj));
  };

  const handleTzChange = (newTz: string) => {
    setTimezone(newTz);
    emitUpdate(newTz, days);
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      gap: '0.75rem',
      padding: '0.85rem',
      borderRadius: '0.75rem',
      border: '1px solid var(--border-light)',
      backgroundColor: 'var(--bg-card)',
      boxSizing: 'border-box',
      width: '100%'
    }}>
      {/* Toggle Switch Header (Best Practice UI) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
          padding: '0.65rem 0.85rem',
          borderRadius: '0.65rem',
          backgroundColor: showHours ? 'var(--primary-glow)' : 'var(--bg-card-hover)',
          border: '1px solid var(--border-light)',
          transition: 'all 0.25s ease'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flex: 1, minWidth: 0 }}>
          <Clock size={18} style={{ color: showHours ? 'var(--primary)' : 'var(--text-muted)', flexShrink: 0 }} />
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
              Jam Operasional Bisnis
            </span>
            <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', marginTop: '0.1rem' }}>
              {showHours ? 'Jam operasional aktif & ditampilkan di katalog' : 'Jam operasional disembunyikan dari katalog'}
            </span>
          </div>
        </div>

        {onToggleShowHours && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
            <span style={{
              fontSize: '0.65rem',
              fontWeight: 800,
              color: showHours ? 'var(--primary)' : 'var(--text-muted)',
              padding: '0.15rem 0.5rem',
              borderRadius: '12px',
              backgroundColor: showHours ? 'rgba(16, 185, 129, 0.15)' : 'rgba(255, 255, 255, 0.08)',
              border: showHours ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid var(--border-light)'
            }}>
              {showHours ? 'TAMPIL' : 'SEMBUNYI'}
            </span>

            {/* iOS/Canva Style Toggle Switch Button */}
            <button
              type="button"
              role="switch"
              aria-checked={showHours}
              onClick={() => onToggleShowHours(!showHours)}
              style={{
                width: '44px',
                height: '24px',
                borderRadius: '14px',
                backgroundColor: showHours ? 'var(--primary)' : 'rgba(255, 255, 255, 0.2)',
                border: showHours ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                padding: '2px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: showHours ? 'flex-end' : 'flex-start',
                transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)'
              }}
            >
              <div
                style={{
                  width: '18px',
                  height: '18px',
                  borderRadius: '50%',
                  backgroundColor: '#ffffff',
                  boxShadow: '0 2px 5px rgba(0,0,0,0.3)',
                  transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)'
                }}
              />
            </button>
          </div>
        )}
      </div>

      {showHours ? (
        <>
          {/* Header + Timezone Selector */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Calendar size={15} style={{ color: 'var(--primary)', flexShrink: 0 }} />
              <span style={{ fontWeight: 800, fontSize: '0.82rem', color: 'var(--text-primary)', letterSpacing: '0.01em' }}>
                Jam Operasional (7 Hari)
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Zona:</span>
              <div style={{ minWidth: '132px' }}>
                <MobileCustomSelect
                  value={timezone}
                  onChange={(val) => handleTzChange(val)}
                  title="Pilih Zona Waktu"
                  subtitle="Menentukan standar jam buka & tutup toko"
                  options={[
                    { value: 'WIB', label: 'WIB (UTC+7)' },
                    { value: 'WITA', label: 'WITA (UTC+8)' },
                    { value: 'WIT', label: 'WIT (UTC+9)' },
                  ]}
                  ariaLabel="Zona Waktu Jam Operasional"
                  triggerStyle={{ minHeight: '44px', padding: '0.3rem 0.65rem', fontSize: '0.74rem' }}
                />
              </div>
            </div>
          </div>

          {/* Grid Table Column Headers */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '48px minmax(0, 1fr) minmax(0, 1fr) auto',
            gap: '0.35rem',
            padding: '0.2rem 0.4rem 0.1rem 0.4rem',
            fontSize: '0.64rem',
            fontWeight: 800,
            color: 'var(--text-secondary)',
            textTransform: 'uppercase',
            letterSpacing: '0.03em'
          }}>
            <span>Hari</span>
            <span style={{ textAlign: 'center' }}>Buka</span>
            <span style={{ textAlign: 'center' }}>Tutup</span>
            <span style={{ textAlign: 'center' }}>Aksi</span>
          </div>

          {/* 7 Days Table Rows */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', width: '100%', boxSizing: 'border-box' }}>
            {INDO_DAYS_LIST.map((day) => {
              const currentSched = days[day] || { open: '08:00', close: '21:00', status: 'open' };
              const isClosed = currentSched.status === 'closed';

              return (
                <div
                  key={day}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '48px minmax(0, 1fr) minmax(0, 1fr) auto',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.35rem 0.45rem',
                    borderRadius: '0.45rem',
                    backgroundColor: isClosed ? 'rgba(239, 68, 68, 0.04)' : 'rgba(255, 255, 255, 0.02)',
                    border: isClosed ? '1px solid rgba(239, 68, 68, 0.2)' : '1px solid var(--border-light)',
                    boxSizing: 'border-box',
                    width: '100%',
                    overflow: 'hidden'
                  }}
                >
                  {/* Col 1: Day Name */}
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                    {day}
                  </span>

                  {/* Col 2 & 3: Time inputs or Closed Label */}
                  {isClosed ? (
                    <span style={{ gridColumn: 'span 2', fontSize: '0.68rem', color: '#ef4444', fontWeight: 800, textAlign: 'center', letterSpacing: '0.03em' }}>
                      TUTUP SEHARIAN
                    </span>
                  ) : (
                    <>
                      <input
                        type="time"
                        className="form-input"
                        style={{ width: '100%', minWidth: 0, padding: '0.12rem 0.1rem', fontSize: '0.7rem', height: '26px', textAlign: 'center', borderRadius: '0.35rem', boxSizing: 'border-box' }}
                        value={currentSched.open}
                        onChange={(e) => {
                          const updatedDays = { ...days, [day]: { ...currentSched, open: e.target.value } };
                          setDays(updatedDays);
                          emitUpdate(timezone, updatedDays);
                        }}
                      />
                      <input
                        type="time"
                        className="form-input"
                        style={{ width: '100%', minWidth: 0, padding: '0.12rem 0.1rem', fontSize: '0.7rem', height: '26px', textAlign: 'center', borderRadius: '0.35rem', boxSizing: 'border-box' }}
                        value={currentSched.close}
                        onChange={(e) => {
                          const updatedDays = { ...days, [day]: { ...currentSched, close: e.target.value } };
                          setDays(updatedDays);
                          emitUpdate(timezone, updatedDays);
                        }}
                      />
                    </>
                  )}

                  {/* Col 4: Status Toggle Button */}
                  <button
                    type="button"
                    onClick={() => {
                      const newStatus = isClosed ? 'open' as const : 'closed' as const;
                      const updatedDays = { ...days, [day]: { ...currentSched, status: newStatus } };
                      setDays(updatedDays);
                      emitUpdate(timezone, updatedDays);
                    }}
                    style={{
                      fontSize: '0.62rem',
                      padding: '0.2rem 0.45rem',
                      borderRadius: '0.35rem',
                      backgroundColor: isClosed ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                      color: isClosed ? '#10b981' : '#ef4444',
                      border: isClosed ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(239, 68, 68, 0.3)',
                      fontWeight: 800,
                      cursor: 'pointer',
                      textAlign: 'center',
                      whiteSpace: 'nowrap',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {isClosed ? 'Buka' : 'Tutup'}
                  </button>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div style={{
          padding: '0.85rem 1rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.65rem',
          backgroundColor: 'var(--bg-card-hover)',
          borderRadius: '0.65rem',
          border: '1px dashed var(--border-light)',
          color: 'var(--text-secondary)'
        }}>
          <div style={{
            width: '26px',
            height: '26px',
            borderRadius: '50%',
            backgroundColor: 'rgba(239, 68, 68, 0.12)',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            color: '#f87171'
          }}>
            <Lock size={13} />
          </div>
          <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
            Jam operasional nonaktif. Bagian jam operasional tidak akan ditampilkan pada katalog publik Anda.
          </span>
        </div>
      )}
    </div>
  );
}
