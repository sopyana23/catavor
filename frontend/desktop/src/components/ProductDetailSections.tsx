import React, { useMemo, useState } from 'react';
import { Calendar, ChevronDown, ChevronUp, Download, FileCheck, Heart, MapPin, Package, ShieldCheck, Sprout, Truck } from 'lucide-react';
import { FormattedText } from './FormattedText';
import { isNonEmptyValue } from '../constants/catalogDomainConstants';

export const ProductDescriptionView: React.FC<{ description?: string; isMobile?: boolean; title?: string }> = ({ description, isMobile = false, title }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!isNonEmptyValue(description)) return null;

  const cleanDesc = description!.trim();
  const isLong = cleanDesc.length > 200 || cleanDesc.split('\n').length > 3;

  return (
    <div style={{
      marginBottom: '1.5rem',
      paddingBottom: '1.25rem',
      borderBottom: '1px solid var(--border-light)'
    }}>
      <h3 style={{
        fontSize: '1.05rem',
        fontWeight: 700,
        color: 'var(--text-primary)',
        marginBottom: '0.65rem',
        letterSpacing: '-0.01em'
      }}>
        {title || 'Deskripsi'}
      </h3>
      
      <div style={{
        position: 'relative',
        lineHeight: '1.7',
        fontSize: '0.925rem',
        color: 'var(--text-secondary)'
      }}>
        <div style={{
          display: (!isExpanded && isLong) ? '-webkit-box' : 'block',
          WebkitLineClamp: (!isExpanded && isLong) ? 4 : undefined,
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
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded(!isExpanded)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            minHeight: isMobile ? '44px' : undefined,
            color: 'var(--primary-strong, var(--primary))',
            fontSize: '0.88rem',
            fontWeight: 700,
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            padding: '0.5rem 0 0.1rem',
            marginTop: '0.25rem',
            transition: 'color 0.2s ease'
          }}
        >
          <span>{isExpanded ? 'Sembunyikan' : 'Lihat Selengkapnya'}</span>
          {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      )}
    </div>
  );
};

export const ProductImportantInfoSection: React.FC<{ item: any; isMobile?: boolean }> = ({ item, isMobile = false }) => {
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

    // 2. Garansi / Kebijakan Toko / Lisensi / DOA / Legalitas Dokumen Properti / Kesegaran Tanaman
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

  const isLong = cleanContent.length > 250 || cleanContent.split('\n').length > 4;

  return (
    <div style={{
      marginBottom: isMobile ? 0 : '1.5rem',
      padding: isMobile ? '1rem' : '0 0 1.25rem',
      borderBottom: '1px solid var(--border-light)'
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
                aria-pressed={isActive}
                onClick={() => {
                  setActiveTabId(info.id);
                  setIsExpanded(false);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  minHeight: isMobile ? '44px' : undefined,
                  padding: isMobile ? '0.38rem 0.85rem' : '0.42rem 0.95rem',
                  borderRadius: '0.5rem',
                  fontSize: isMobile ? '0.78rem' : '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.15s ease',
                  backgroundColor: isActive ? 'var(--primary)' : 'rgba(255, 255, 255, 0.03)',
                  color: isActive ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                  border: isActive ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                  boxShadow: isActive ? '0 2px 8px rgba(var(--primary-rgb), 0.2)' : 'none',
                  flexShrink: 0
                }}
              >
                <IconComp size={13} style={{ color: isActive ? 'var(--on-primary, #ffffff)' : 'var(--primary-strong, var(--primary))' }} />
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
            aria-expanded={isExpanded}
            onClick={() => setIsExpanded(!isExpanded)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              minHeight: isMobile ? '44px' : undefined,
              color: 'var(--primary-strong, var(--primary))',
              fontSize: isMobile ? '0.8rem' : '0.84rem',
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
            {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
        )}
      </div>
    </div>
  );
};
