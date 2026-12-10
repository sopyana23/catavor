import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Headphones,
  MessageSquare,
  Mail,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Building2,
  MapPin,
  Phone,
  Clock,
  X
} from 'lucide-react';
import { useModalBackHandler } from '../utils/navigation';
import { resolvePlatformIdentity } from '../../../shared/platform/companyProfile';

export interface TabletOfficialContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  platformSettings?: Record<string, string>;
}

export const TabletOfficialContactModal: React.FC<TabletOfficialContactModalProps> = ({
  isOpen,
  onClose,
  showToast,
  platformSettings
}) => {
  const [copiedType, setCopiedType] = useState<'wa' | 'email' | null>(null);
  const [internalSettings, setInternalSettings] = useState<Record<string, string>>({});

  useModalBackHandler({
    isOpen,
    onClose,
    modalId: 'tablet_official_contact_modal'
  });

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Dynamically fetch platform contact & company profile settings if incomplete
  useEffect(() => {
    if (!isOpen) return;
    if (
      platformSettings &&
      (platformSettings.platform_official_whatsapp || platformSettings.contact_whatsapp || platformSettings.platform_official_email) &&
      platformSettings.company_address !== undefined
    ) {
      return;
    }

    let isMounted = true;
    fetch('/api/settings')
      .then(res => res.json())
      .then(json => {
        if (isMounted && json && json.success && json.data) {
          setInternalSettings(json.data);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [isOpen, platformSettings]);

  if (!isOpen) return null;

  const activeSettings = { ...internalSettings, ...platformSettings };
  const identity = resolvePlatformIdentity(activeSettings);

  const WA_CLEAN = identity.officialWhatsappDigits;
  const WA_NUMBER = identity.officialWhatsappFormatted;
  const EMAIL_ADDRESS = identity.officialEmail;

  const handleCopy = (text: string, type: 'wa' | 'email') => {
    try {
      navigator.clipboard.writeText(text);
      setCopiedType(type);
      if (showToast) {
        showToast(type === 'wa' ? 'Nomor WhatsApp resmi berhasil disalin.' : 'Alamat email resmi berhasil disalin.', 'success');
      }
      setTimeout(() => setCopiedType(null), 2200);
    } catch {
      if (showToast) showToast('Gagal menyalin ke clipboard.', 'error');
    }
  };

  const handleOpenWA = () => {
    window.open(`https://wa.me/${WA_CLEAN}?text=${encodeURIComponent(`Halo Tim Bantuan ${identity.brandName}, saya memerlukan informasi layanan katalog.`)}`, '_blank', 'noopener,noreferrer');
  };

  const handleOpenEmail = () => {
    window.open(`mailto:${EMAIL_ADDRESS}?subject=${encodeURIComponent(`Permintaan Bantuan Pengelolaan Katalog ${identity.brandName}`)}`, '_blank', 'noopener,noreferrer');
  };

  return createPortal(
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.72)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        padding: '1.5rem',
        animation: 'fadeIn 0.2s ease-out'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tablet-official-contact-title"
        className="glass-panel"
        style={{
          width: '100%',
          maxWidth: '540px',
          maxHeight: '90vh',
          backgroundColor: 'var(--bg-card, #1e293b)',
          borderRadius: '1.25rem',
          border: '1px solid var(--border-light, rgba(255, 255, 255, 0.12))',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.65)',
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          color: 'var(--text-primary, #ffffff)',
          overflow: 'hidden',
          boxSizing: 'border-box'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Floating Top Header (Pinned at top - Never sinks on scroll) */}
        <div
          style={{
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '1.25rem 1.75rem',
            backgroundColor: 'var(--bg-card, #1e293b)',
            borderBottom: '1px solid var(--border-light, rgba(255, 255, 255, 0.1))',
            boxShadow: '0 2px 10px rgba(0, 0, 0, 0.15)',
            zIndex: 10
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '0.85rem',
                backgroundColor: 'var(--primary-glow, rgba(2, 132, 199, 0.15))',
                border: '1px solid var(--border-light, rgba(2, 132, 199, 0.35))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--primary, #0284c7)',
                flexShrink: 0
              }}
            >
              <Headphones size={22} strokeWidth={1.75} />
            </div>
            <div>
              <h3
                id="tablet-official-contact-title"
                style={{
                  margin: 0,
                  fontSize: '1.15rem',
                  fontWeight: 800,
                  color: 'var(--text-primary, #ffffff)',
                  letterSpacing: '-0.01em'
                }}
              >
                Kontak Resmi {identity.brandName}
              </h3>
              <span
                style={{
                  fontSize: '0.78rem',
                  color: 'var(--text-secondary, #94a3b8)',
                  marginTop: '0.15rem',
                  display: 'block'
                }}
              >
                Saluran bantuan &amp; komunikasi resmi terverifikasi
              </span>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup dialog kontak resmi"
            onClick={onClose}
            style={{
              minWidth: '44px',
              minHeight: '44px',
              borderRadius: '0.5rem',
              border: 'none',
              backgroundColor: 'var(--bg-deep, rgba(255, 255, 255, 0.05))',
              color: 'var(--text-secondary, #94a3b8)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
            title="Tutup Modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Content Body (Content scrolls underneath the floating header) */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
            overscrollBehavior: 'contain',
            padding: '1.4rem 1.75rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.2rem',
            boxSizing: 'border-box'
          }}
        >

        {/* Channel 1: WhatsApp */}
        <div
          style={{
            padding: '1rem 1.15rem',
            borderRadius: '0.95rem',
            backgroundColor: 'var(--bg-deep, rgba(0, 0, 0, 0.2))',
            border: '1px solid var(--border-light, rgba(255, 255, 255, 0.1))',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '0.65rem',
                backgroundColor: 'rgba(16, 185, 129, 0.14)',
                border: '1px solid rgba(16, 185, 129, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#10b981',
                flexShrink: 0
              }}
            >
              <MessageSquare size={19} strokeWidth={1.75} />
            </div>
            <span style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary, #ffffff)' }}>
              WhatsApp CS
            </span>
          </div>

          <div
            style={{
              padding: '0.65rem 0.85rem',
              borderRadius: '0.6rem',
              backgroundColor: 'var(--bg-card, rgba(255, 255, 255, 0.04))',
              border: '1px solid var(--border-light, rgba(255, 255, 255, 0.08))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontFamily: 'monospace',
              fontSize: '0.92rem',
              fontWeight: 700,
              color: 'var(--text-primary, #ffffff)'
            }}
          >
            <span>{WA_NUMBER}</span>
          </div>

          {/* Action Buttons Row */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '0.65rem' }}>
            <button
              type="button"
              onClick={handleOpenWA}
              style={{
                minHeight: '44px',
                padding: '0.65rem 1.15rem',
                borderRadius: '0.65rem',
                backgroundColor: '#16a34a',
                color: '#ffffff',
                border: 'none',
                fontSize: '0.84rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.45rem',
                cursor: 'pointer',
                boxShadow: '0 2px 10px rgba(22, 163, 74, 0.3)',
                transition: 'all 0.15s ease'
              }}
            >
              <ExternalLink size={15} />
              <span>Buka WhatsApp</span>
            </button>
            <button
              type="button"
              onClick={() => handleCopy(WA_NUMBER, 'wa')}
              style={{
                minHeight: '44px',
                padding: '0.65rem 1rem',
                borderRadius: '0.65rem',
                backgroundColor: 'var(--bg-card, rgba(255, 255, 255, 0.06))',
                color: 'var(--text-primary, #ffffff)',
                border: '1px solid var(--border-light, rgba(255, 255, 255, 0.15))',
                fontSize: '0.8rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
              title="Salin Nomor WhatsApp"
            >
              {copiedType === 'wa' ? <Check size={15} color="#10b981" /> : <Copy size={15} />}
              <span>{copiedType === 'wa' ? 'Tersalin' : 'Salin Nomor'}</span>
            </button>
          </div>
        </div>

        {/* Channel 2: Email */}
        <div
          style={{
            padding: '1rem 1.15rem',
            borderRadius: '0.95rem',
            backgroundColor: 'var(--bg-deep, rgba(0, 0, 0, 0.2))',
            border: '1px solid var(--border-light, rgba(255, 255, 255, 0.1))',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '0.65rem',
                backgroundColor: 'var(--primary-glow, rgba(2, 132, 199, 0.14))',
                border: '1px solid var(--border-light, rgba(2, 132, 199, 0.35))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--primary, #0284c7)',
                flexShrink: 0
              }}
            >
              <Mail size={19} strokeWidth={1.75} />
            </div>
            <span style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary, #ffffff)' }}>
              Email Layanan
            </span>
          </div>

          <div
            style={{
              padding: '0.65rem 0.85rem',
              borderRadius: '0.6rem',
              backgroundColor: 'var(--bg-card, rgba(255, 255, 255, 0.04))',
              border: '1px solid var(--border-light, rgba(255, 255, 255, 0.08))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontFamily: 'monospace',
              fontSize: '0.92rem',
              fontWeight: 700,
              color: 'var(--text-primary, #ffffff)'
            }}
          >
            <span>{EMAIL_ADDRESS}</span>
          </div>

          {/* Action Buttons Row */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '0.65rem' }}>
            <button
              type="button"
              onClick={handleOpenEmail}
              style={{
                minHeight: '44px',
                padding: '0.65rem 1.15rem',
                borderRadius: '0.65rem',
                backgroundColor: 'var(--primary, #0284c7)',
                color: 'var(--on-primary, #ffffff)',
                border: 'none',
                fontSize: '0.84rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.45rem',
                cursor: 'pointer',
                boxShadow: '0 2px 10px var(--primary-glow, rgba(2, 132, 199, 0.3))',
                transition: 'all 0.15s ease'
              }}
            >
              <ExternalLink size={15} />
              <span>Kirim Email</span>
            </button>
            <button
              type="button"
              onClick={() => handleCopy(EMAIL_ADDRESS, 'email')}
              style={{
                minHeight: '44px',
                padding: '0.65rem 1rem',
                borderRadius: '0.65rem',
                backgroundColor: 'var(--bg-card, rgba(255, 255, 255, 0.06))',
                color: 'var(--text-primary, #ffffff)',
                border: '1px solid var(--border-light, rgba(255, 255, 255, 0.15))',
                fontSize: '0.8rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
              title="Salin Alamat Email"
            >
              {copiedType === 'email' ? <Check size={15} color="#10b981" /> : <Copy size={15} />}
              <span>{copiedType === 'email' ? 'Tersalin' : 'Salin Email'}</span>
            </button>
          </div>
        </div>

        {/* Company Identity & Operational Card */}
        {(identity.companyName || identity.companyAddress || identity.companyPhone || identity.companyOperationalHours) && (
          <div
            style={{
              padding: '0.85rem 1rem',
              borderRadius: '0.9rem',
              backgroundColor: 'var(--bg-deep, rgba(0, 0, 0, 0.16))',
              border: '1px solid var(--border-light, rgba(255, 255, 255, 0.1))',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.45rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary, #ffffff)' }}>
              <Building2 size={15} style={{ color: 'var(--primary, #0284c7)', flexShrink: 0 }} />
              <span>{identity.companyName}</span>
            </div>
            {identity.companyAddress && (
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.74rem', color: 'var(--text-secondary, #94a3b8)', lineHeight: 1.45 }}>
                <MapPin size={14} style={{ flexShrink: 0, marginTop: '2px', color: 'var(--text-muted)' }} />
                <span>{identity.companyAddress}</span>
              </div>
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.73rem', color: 'var(--text-secondary, #94a3b8)' }}>
              {identity.companyPhone && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Phone size={13} style={{ color: 'var(--text-muted)' }} />
                  <span>{identity.companyPhone}</span>
                </span>
              )}
              {identity.companyOperationalHours && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Clock size={13} style={{ color: 'var(--text-muted)' }} />
                  <span>{identity.companyOperationalHours}</span>
                </span>
              )}
            </div>
          </div>
        )}

        {/* Security Assurance Notice */}
        <div
          style={{
            padding: '0.85rem 1rem',
            borderRadius: '0.85rem',
            backgroundColor: 'rgba(2, 132, 199, 0.06)',
            border: '1px solid var(--border-light, rgba(2, 132, 199, 0.2))',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.65rem'
          }}
        >
          <ShieldCheck size={19} style={{ color: 'var(--primary, #0284c7)', flexShrink: 0, marginTop: '2px' }} />
          <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--text-secondary, #94a3b8)', lineHeight: 1.45 }}>
            <strong style={{ color: 'var(--text-primary, #ffffff)' }}>Perlindungan Keamanan:</strong> Tim {identity.brandName} tidak pernah meminta kata sandi akun Anda atau pengiriman pembayaran di luar invoice resmi. Pastikan selalu berkomunikasi hanya melalui kontak terverifikasi di atas.
          </p>
        </div>

        </div>

        {/* Floating / Pinned Bottom Footer Bar */}
        <div
          style={{
            flexShrink: 0,
            display: 'flex',
            justifyContent: 'flex-end',
            padding: '0.85rem 1.75rem 1.15rem',
            backgroundColor: 'var(--bg-card, #1e293b)',
            borderTop: '1px solid var(--border-light, rgba(255, 255, 255, 0.1))',
            boxShadow: '0 -2px 10px rgba(0, 0, 0, 0.15)',
            zIndex: 10
          }}
        >
          <button
            type="button"
            aria-label="Tutup dialog kontak resmi"
            onClick={onClose}
            style={{
              minHeight: '44px',
              padding: '0.65rem 1.5rem',
              borderRadius: '0.65rem',
              backgroundColor: 'var(--bg-deep, rgba(255, 255, 255, 0.06))',
              color: 'var(--text-primary, #ffffff)',
              border: '1px solid var(--border-light, rgba(255, 255, 255, 0.15))',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            Tutup
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
