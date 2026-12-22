import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  FileText,
  HelpCircle,
  KeyRound,
  LogIn,
  Mail,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import { SharedHelpKnowledgeBase } from './SharedHelpKnowledgeBase';
import { interpolatePlatformText, resolvePlatformIdentity } from '../platform/companyProfile';
import { useScrollToTopOnNavigation } from '../navigation/scrollToPageTop';

export interface PublicHelpFaqItem {
  id?: number | string;
  question?: string;
  answer?: string;
  q?: string;
  a?: string;
  category?: string;
}

export interface SharedPublicHelpPageProps {
  formFactor: 'desktop' | 'tablet' | 'mobile';
  platformSettings?: Record<string, string>;
  faqs?: PublicHelpFaqItem[];
  onNavigate?: (path: string) => void;
}

/**
 * Halaman Pusat Bantuan & Dukungan publik (/bantuan, /help, /support)
 * yang konsisten antar Desktop, Tablet, dan Mobile.
 */
export const SharedPublicHelpPage: React.FC<SharedPublicHelpPageProps> = ({
  formFactor,
  platformSettings = {},
  faqs = [],
  onNavigate,
}) => {
  const [fetchedFaqs, setFetchedFaqs] = useState<PublicHelpFaqItem[]>([]);
  const [expandedIdx, setExpandedIdx] = useState<number | null>(0);
  const isMobile = formFactor === 'mobile';
  const isDesktop = formFactor === 'desktop';

  useScrollToTopOnNavigation([], {
    skipInitial: false,
    respectHashOnInitial: false,
  });

  useEffect(() => {
    if (faqs && faqs.length > 0) return;
    let active = true;
    fetch('/api/faqs', { cache: 'no-store' })
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        const list = Array.isArray(json?.data) ? json.data : Array.isArray(json?.faqs) ? json.faqs : [];
        if (list.length > 0) setFetchedFaqs(list);
      })
      .catch(() => {
        // Gunakan daftar panduan statis bila endpoint tidak terjangkau.
      });
    return () => {
      active = false;
    };
  }, [faqs]);

  const identity = resolvePlatformIdentity(platformSettings);
  const waDigits = identity.officialWhatsappDigits;
  const officialEmail = identity.officialEmail;
  const faqList = (faqs && faqs.length > 0 ? faqs : fetchedFaqs).slice(0, 12);

  const goTo = (e: React.MouseEvent, targetPath: string) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(targetPath);
    }
  };

  return (
    <div
      style={{
        maxWidth: isDesktop ? '1280px' : '900px',
        width: '100%',
        margin: '0 auto',
        padding: isMobile ? '1rem 0.9rem 4rem' : isDesktop ? '1.75rem 2rem 4rem' : '1.75rem 1.5rem 4rem',
        boxSizing: 'border-box',
        color: '#0f172a',
        fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      }}
    >
      {/* Hero Banner */}
      <section
        style={{
          borderRadius: isMobile ? '1rem' : '1.25rem',
          backgroundColor: '#ffffff',
          border: '1px solid #e2e8f0',
          padding: isMobile ? '1.25rem' : '1.75rem 2rem',
          boxShadow: '0 4px 20px rgba(15, 23, 42, 0.04)',
          marginBottom: '1.25rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.6rem' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '0.75rem',
              backgroundColor: '#eff6ff',
              border: '1px solid #bfdbfe',
              color: '#2563eb',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <HelpCircle size={20} />
          </div>
          <div>
            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#2563eb', letterSpacing: '0.06em', textTransform: 'uppercase', display: 'block' }}>
              Pusat Bantuan Resmi {identity.brandName}
            </span>
            <h1 style={{ margin: 0, fontSize: isMobile ? '1.35rem' : '1.65rem', fontWeight: 900, color: '#0f172a', lineHeight: 1.2 }}>
              Bantuan &amp; Panduan Penggunaan
            </h1>
          </div>
        </div>
        <p style={{ margin: 0, fontSize: isMobile ? '0.84rem' : '0.92rem', color: '#475569', lineHeight: 1.6, maxWidth: '68ch' }}>
          Temukan panduan pengelolaan katalog digital, pemulihan akses akun, ketentuan transaksi aman, serta kontak layanan dukungan resmi {identity.brandName}.
        </p>

        {/* Quick Actions Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, minmax(0, 1fr))',
            gap: '0.75rem',
            marginTop: '1.15rem',
          }}
        >
          <a
            href="/forgot-password"
            onClick={(e) => goTo(e, '/forgot-password')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
              padding: '0.8rem 0.95rem',
              borderRadius: '0.85rem',
              border: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc',
              color: '#0f172a',
              textDecoration: 'none',
              minHeight: '48px',
              boxSizing: 'border-box',
            }}
          >
            <KeyRound size={18} color="#2563eb" style={{ flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: '0.84rem', fontWeight: 800 }}>Pemulihan Kata Sandi</div>
              <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Reset sandi akun via kode OTP</div>
            </div>
          </a>

          <a
            href="/terms"
            onClick={(e) => goTo(e, '/terms')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
              padding: '0.8rem 0.95rem',
              borderRadius: '0.85rem',
              border: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc',
              color: '#0f172a',
              textDecoration: 'none',
              minHeight: '48px',
              boxSizing: 'border-box',
            }}
          >
            <FileText size={18} color="#0284c7" style={{ flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: '0.84rem', fontWeight: 800 }}>Pedoman &amp; Kebijakan</div>
              <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Syarat, privasi, &amp; aturan platform</div>
            </div>
          </a>

          <a
            href="/login"
            onClick={(e) => goTo(e, '/login')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
              padding: '0.8rem 0.95rem',
              borderRadius: '0.85rem',
              border: '1px solid #bfdbfe',
              backgroundColor: '#eff6ff',
              color: '#1e3a8a',
              textDecoration: 'none',
              minHeight: '48px',
              boxSizing: 'border-box',
            }}
          >
            <LogIn size={18} color="#2563eb" style={{ flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: '0.84rem', fontWeight: 800 }}>Masuk ke Dashboard</div>
              <div style={{ fontSize: '0.72rem', color: '#1d4ed8' }}>Buat tiket kendala di helpdesk</div>
            </div>
          </a>
        </div>
      </section>

      {/* Public Help Knowledge Base */}
      <section style={{ marginBottom: '1.25rem' }}>
        <SharedHelpKnowledgeBase
          formFactor={formFactor}
          onOpenCreateTicket={() => {
            if (onNavigate) {
              onNavigate('/login');
            } else {
              window.location.href = '/login';
            }
          }}
        />
      </section>

      {/* Pertanyaan Umum (FAQ) */}
      {faqList.length > 0 && (
        <section
          style={{
            borderRadius: isMobile ? '1rem' : '1.25rem',
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            padding: isMobile ? '1.1rem' : '1.5rem',
            marginBottom: '1.25rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '0.9rem' }}>
            <BookOpen size={18} color="#2563eb" />
            <h2 style={{ margin: 0, fontSize: isMobile ? '1.05rem' : '1.2rem', fontWeight: 800, color: '#0f172a' }}>
              Pertanyaan Umum
            </h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            {faqList.map((item, idx) => {
              const isOpen = expandedIdx === idx;
              const qText = interpolatePlatformText(item.question || item.q || '', platformSettings);
              const aText = interpolatePlatformText(item.answer || item.a || '', platformSettings);
              if (!qText) return null;
              return (
                <div
                  key={item.id || idx}
                  style={{
                    borderRadius: '0.8rem',
                    border: isOpen ? '1px solid #bfdbfe' : '1px solid #e2e8f0',
                    backgroundColor: isOpen ? '#f8fafc' : '#ffffff',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedIdx(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      background: 'none',
                      border: 'none',
                      padding: isMobile ? '0.85rem 0.95rem' : '0.95rem 1.15rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      cursor: 'pointer',
                      minHeight: '44px',
                      color: '#0f172a',
                    }}
                  >
                    <span style={{ fontSize: isMobile ? '0.84rem' : '0.9rem', fontWeight: 700, lineHeight: 1.4 }}>
                      {qText}
                    </span>
                    <ChevronDown
                      size={16}
                      color={isOpen ? '#2563eb' : '#64748b'}
                      style={{
                        flexShrink: 0,
                        transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease',
                      }}
                    />
                  </button>
                  {isOpen && (
                    <div
                      style={{
                        padding: isMobile ? '0 0.95rem 0.9rem' : '0 1.15rem 1rem',
                        fontSize: isMobile ? '0.8rem' : '0.86rem',
                        color: '#475569',
                        lineHeight: 1.6,
                        borderTop: '1px solid #e2e8f0',
                        paddingTop: '0.75rem',
                      }}
                    >
                      {aText}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Kontak Resmi Dukungan Platform */}
      <section
        style={{
          borderRadius: isMobile ? '1rem' : '1.25rem',
          backgroundColor: '#f8fafc',
          border: '1px solid #e2e8f0',
          padding: isMobile ? '1.1rem' : '1.35rem 1.5rem',
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          alignItems: isMobile ? 'stretch' : 'center',
          justifyContent: 'space-between',
          gap: '1rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.7rem' }}>
          <ShieldCheck size={20} color="#2563eb" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f172a' }}>
              Butuh bantuan langsung dari Tim {identity.brandName}?
            </div>
            <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '0.2rem' }}>
              Operasional: {identity.companyOperationalHours || 'Senin - Jumat, 09:00 - 17:00 WIB'} • {officialEmail}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
          {waDigits && (
            <a
              href={`https://wa.me/${waDigits}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
                minHeight: '44px',
                padding: '0 1rem',
                borderRadius: '0.7rem',
                backgroundColor: '#15803d',
                color: '#ffffff',
                fontSize: '0.82rem',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              <MessageCircle size={15} />
              <span>WhatsApp Resmi</span>
            </a>
          )}
          <a
            href={`mailto:${officialEmail}`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              minHeight: '44px',
              padding: '0 1rem',
              borderRadius: '0.7rem',
              backgroundColor: '#ffffff',
              border: '1px solid #cbd5e1',
              color: '#0f172a',
              fontSize: '0.82rem',
              fontWeight: 700,
              textDecoration: 'none',
            }}
          >
            <Mail size={15} />
            <span>Email Support</span>
          </a>
        </div>
      </section>
    </div>
  );
};
