import React, { useState } from 'react';
import '../styles/tabletAbout.css';
import '../../../shared/theme/storefrontAboutLayouts.css';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Globe,
  Info,
  MapPin,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import { analyzeAboutContent } from '../../../shared/theme/aboutLayoutIntelligence';
import { resolveCoverObjectPosition } from '../../../shared/theme/storefrontThemeStudio';
import { buildPublicStorePath } from '../../../shared/custom-domain/hostContext';
import { useScrollToTopOnNavigation } from '../../../shared/navigation/scrollToPageTop';
import type { BrandMediaKind } from '../../../shared/media/brandMediaLightbox';
import { smartBack } from '../utils/navigation';
import { buildWALink, type ResolvedWAContact } from '../utils/tabletStorefrontContactHelpers';
import { renderAboutIcon } from '../utils/tabletProductDetailHelpers';
import { cleanEmoji } from '../utils/tabletAboutHelpers';
import {
  OperationalHoursCard,
  WhatsAppContactsCard,
  OfficialWebsiteCard,
  SocialMediaSection,
} from './TabletAboutComponents';

const FormattedText = React.lazy(() =>
  import('./FormattedText').then((m) => ({ default: m.FormattedText })),
);

export interface TabletStoreAboutViewProps {
  slug: string;
  settings: any;
  isTabletMini: boolean;
  storefrontWA: ResolvedWAContact;
  onBackToCatalog: () => void;
  onOpenBrandMediaPreview: (kind: BrandMediaKind, rawUrl?: string | null) => void;
  onSafeExternalRedirect: (rawUrl?: string, e?: React.MouseEvent) => void;
}

export const TabletStoreAboutView: React.FC<TabletStoreAboutViewProps> = ({
  slug,
  settings,
  isTabletMini,
  storefrontWA,
  onBackToCatalog,
  onOpenBrandMediaPreview,
  onSafeExternalRedirect,
}) => {
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);

  useScrollToTopOnNavigation([slug], {
    skipInitial: false,
    respectHashOnInitial: false,
  });

  const descResetKey = `${slug}::${settings.about_description ?? ''}`;
  const [prevDescResetKey, setPrevDescResetKey] = useState(descResetKey);
  if (prevDescResetKey !== descResetKey) {
    setPrevDescResetKey(descResetKey);
    setIsDescriptionExpanded(false);
  }

  const getPremiumIcon = (card: any) => {
    if (card.icon) {
      return renderAboutIcon(card.icon, 22);
    }
    const t = (card.title || '').toLowerCase();
    if (t.includes('sehat') || t.includes('garansi') || t.includes('kesehatan') || t.includes('kualitas')) {
      return renderAboutIcon('shield', 22);
    }
    if (t.includes('aman') || t.includes('transaksi') || t.includes('bayar') || t.includes('percaya')) {
      return renderAboutIcon('lock', 22);
    }
    if (t.includes('tanya') || t.includes('konsultasi') || t.includes('care') || t.includes('layanan') || t.includes('pelanggan')) {
      return renderAboutIcon('message', 22);
    }
    return renderAboutIcon('compass', 22);
  };

  const hasTitle = Boolean(settings.about_title && settings.about_title.trim());
  const hasSlogan = Boolean(settings.about_slogan && settings.about_slogan.trim());
  const hasLocation = Boolean(settings.about_location && settings.about_location.trim());
  const hasHours = Boolean(settings.show_hours === true);
  const hasWhatsapp = Boolean(storefrontWA.cleanNumber);
  const hasWebsite = Boolean(settings.official_website && settings.official_website.trim());

  const analysis = analyzeAboutContent({
    aboutDescription: settings.about_description,
    aboutCards: settings.about_cards,
    aboutDisclaimer: settings.about_disclaimer,
    hasLocation,
    hasHours,
    hasWhatsapp,
    hasWebsite,
    socialLinks: settings.social_links,
  });

  const parsedCards = analysis.cards;
  const hasDescription = analysis.hasDescription;
  const hasCards = analysis.hasCards;
  const hasSocial = analysis.hasSocial;
  const hasAnyContactChannel = analysis.hasAnyContactChannel;
  const shouldClampDescription = Boolean(isTabletMini && analysis.shouldCollapseOnNarrow);

  const aboutCoverUrl = (settings?.store_cover_url || '').trim();
  const hasAboutCover = Boolean(aboutCoverUrl);
  const aboutLogoUrl = (settings?.store_logo_url || '').trim();
  const hasAboutLogo = Boolean(aboutLogoUrl);
  const aboutCoverPos = resolveCoverObjectPosition(settings?.store_cover_position);

  const tabletShowcaseContent = (
    <>
      <div
        className="catavor-about-showcase-brand"
        style={{ display: 'flex', alignItems: hasAboutCover ? 'flex-start' : 'center', gap: '1rem', flex: 1, minWidth: '220px' }}
      >
        <div
          className={`catavor-about-logo${hasAboutLogo ? ' catavor-brand-media-clickable' : ''}`}
          role={hasAboutLogo ? 'button' : undefined}
          tabIndex={hasAboutLogo ? 0 : undefined}
          aria-label={hasAboutLogo ? `Lihat foto profil ${settings.store_title || 'Katalog Resmi'} ukuran penuh` : undefined}
          onClick={
            hasAboutLogo
              ? (e) => {
                  e.stopPropagation();
                  onOpenBrandMediaPreview('logo', aboutLogoUrl);
                }
              : undefined
          }
          onKeyDown={
            hasAboutLogo
              ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenBrandMediaPreview('logo', aboutLogoUrl);
                  }
                }
              : undefined
          }
          style={{
            width: '58px',
            height: '58px',
            borderRadius: '14px',
            backgroundColor: 'var(--bg-card)',
            color: 'var(--primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            border: '1px solid var(--border-light)',
            overflow: 'hidden',
          }}
        >
          {hasAboutLogo ? (
            <img src={aboutLogoUrl} alt={settings.store_title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <Info size={26} />
          )}
        </div>
        <div style={{ minWidth: 0 }}>
          <div className="catavor-about-title-row" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <h1
              className="catavor-about-title"
              style={{ fontSize: '1.42rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, fontFamily: 'var(--font-heading)' }}
            >
              {hasTitle ? settings.about_title : `Tentang ${settings.store_title || 'Catavor'}`}
            </h1>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                fontSize: '0.72rem',
                fontWeight: 700,
                padding: '0.15rem 0.5rem',
                borderRadius: '999px',
                backgroundColor: 'var(--bg-card)',
                color: 'var(--primary-strong, var(--primary))',
                border: '1px solid var(--border-light)',
              }}
            >
              <CheckCircle2 size={12} /> Resmi
            </span>
          </div>
          {hasSlogan && (
            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', margin: '0.28rem 0 0 0', lineHeight: 1.5 }}>
              {settings.about_slogan}
            </p>
          )}
        </div>
      </div>
      {storefrontWA.cleanNumber && (
        <div className="catavor-about-showcase-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <a
            href={buildWALink(
              storefrontWA.cleanNumber,
              `Halo ${settings.store_title || 'Admin'}, saya ingin bertanya mengenai profil dan layanan di katalog Anda.`,
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="catavor-about-cta"
            style={{
              minHeight: '44px',
              textDecoration: 'none',
              padding: '0.55rem 1.2rem',
              fontSize: '0.84rem',
              borderRadius: '10px',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              backgroundColor: 'var(--primary)',
              color: 'var(--on-primary, #ffffff)',
            }}
          >
            <MessageCircle size={16} />
            <span>Hubungi Penjual</span>
          </a>
        </div>
      )}
    </>
  );

  return (
    <div
      className="animate-fade-in catavor-about-page"
      style={{ maxWidth: '1024px', margin: '1.2rem auto 2rem auto', padding: isTabletMini ? '0 1rem' : '0 1.5rem' }}
    >
      {/* Borderless Inline Back Navigation & Breadcrumb */}
      <nav aria-label="Navigasi Tentang Kami" className="catavor-about-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => {
              const currentSlug = slug || settings?.slug || '';
              smartBack(() => {
                onBackToCatalog();
                window.scrollTo({ top: 0, behavior: 'smooth' });
                if (currentSlug) {
                  window.history.replaceState({}, '', buildPublicStorePath(currentSlug));
                }
              });
            }}
            className="catavor-about-back-btn"
            style={{ minHeight: '44px', padding: '0.5rem 1.05rem', fontSize: '0.84rem' }}
            title="Kembali ke Daftar Katalog Produk"
          >
            <ArrowLeft size={16} />
            <span>Kembali ke Katalog</span>
          </button>

          {!isTabletMini && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              <span style={{ color: 'var(--text-muted)' }}>Katalog</span>
              <span aria-hidden="true">/</span>
              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{settings.store_title || 'Katalog'}</span>
              <span aria-hidden="true">/</span>
              <span style={{ fontWeight: 700, color: 'var(--primary-strong, var(--primary))', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                <Info size={14} /> Tentang Kami
              </span>
            </div>
          )}
        </div>
      </nav>

      {/* Showcase Hero Banner */}
      <div
        className={`catavor-about-showcase-banner${hasAboutCover ? ' has-store-cover' : ''}`}
        data-has-cover={hasAboutCover ? 'true' : undefined}
      >
        {hasAboutCover ? (
          <>
            <div
              className="catavor-hero-cover-strip catavor-about-cover-strip catavor-brand-media-clickable"
              role="button"
              tabIndex={0}
              aria-label={`Lihat sampul ${settings.store_title || 'Tentang Kami'} ukuran penuh`}
              onClick={() => onOpenBrandMediaPreview('cover', aboutCoverUrl)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenBrandMediaPreview('cover', aboutCoverUrl);
                }
              }}
            >
              <img
                src={aboutCoverUrl}
                alt={`Sampul ${settings.store_title || 'Tentang Kami'}`}
                style={{ objectPosition: aboutCoverPos }}
              />
            </div>
            <div className="catavor-about-showcase-body">{tabletShowcaseContent}</div>
          </>
        ) : (
          tabletShowcaseContent
        )}
      </div>

      {/* Dynamic About Layout Grid with Tablet Mini Fallback */}
      <div
        className="tablet-about-bento catavor-about-grid"
        data-about-flow={analysis.shouldReflowShortNarrative ? 'reflow-short' : 'standard'}
        style={isTabletMini ? { gridTemplateColumns: '1fr', gap: '1.25rem' } : undefined}
      >
        {/* LEFT COLUMN: Narrative & Value Cards */}
        <div className="catavor-about-narrative-col" style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
          {/* Card 1: Profil & Cerita Toko */}
          <div className="tablet-bento-card catavor-about-card">
            <div
              className="catavor-about-profile-header catavor-about-profile-header--duplicate"
              style={{ display: 'flex', alignItems: 'center', gap: '1rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '1.25rem' }}
            >
              <div
                className={`catavor-about-logo${settings.store_logo_url ? ' catavor-brand-media-clickable' : ''}`}
                role={settings.store_logo_url ? 'button' : undefined}
                tabIndex={settings.store_logo_url ? 0 : undefined}
                aria-label={settings.store_logo_url ? `Lihat foto profil ${settings.store_title || 'Katalog Resmi'} ukuran penuh` : undefined}
                onClick={settings.store_logo_url ? () => onOpenBrandMediaPreview('logo', settings.store_logo_url) : undefined}
                onKeyDown={
                  settings.store_logo_url
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onOpenBrandMediaPreview('logo', settings.store_logo_url);
                        }
                      }
                    : undefined
                }
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--primary-glow)',
                  color: 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  border: '1px solid var(--border-light)',
                  overflow: 'hidden',
                }}
              >
                {settings.store_logo_url ? (
                  <img src={settings.store_logo_url} alt={settings.store_title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <Info size={24} />
                )}
              </div>
              <div>
                <div className="catavor-about-title-row" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <h1
                    className="catavor-about-title"
                    style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, fontFamily: 'var(--font-heading)' }}
                  >
                    {hasTitle ? settings.about_title : `Tentang ${settings.store_title || 'Catavor'}`}
                  </h1>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.5rem',
                      borderRadius: '999px',
                      backgroundColor: 'var(--primary-glow)',
                      color: 'var(--primary-strong, var(--primary))',
                      border: '1px solid var(--border-light)',
                    }}
                  >
                    <CheckCircle2 size={12} /> Resmi
                  </span>
                </div>
                {hasSlogan && (
                  <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', margin: '0.25rem 0 0 0' }}>
                    {settings.about_slogan}
                  </p>
                )}
              </div>
            </div>

            {hasDescription ? (
              <div style={{ marginTop: '1.25rem' }}>
                <div
                  className={`catavor-about-description catavor-about-desc-collapsible${shouldClampDescription && !isDescriptionExpanded ? ' is-collapsed' : ''}`}
                  data-prose-length={analysis.isLongEditorialProse ? 'long' : 'short'}
                  style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: '1.75' }}
                >
                  <React.Suspense fallback={<span>{settings.about_description || ''}</span>}>
                    <FormattedText text={settings.about_description || ''} />
                  </React.Suspense>
                </div>
                {shouldClampDescription && (
                  <div className="catavor-about-readmore-wrap">
                    <button
                      type="button"
                      className="catavor-about-readmore-btn"
                      aria-expanded={isDescriptionExpanded}
                      onClick={() => setIsDescriptionExpanded((prev) => !prev)}
                    >
                      {isDescriptionExpanded ? (
                        <>
                          <span>Ringkas Cerita</span>
                          <ChevronUp size={15} />
                        </>
                      ) : (
                        <>
                          <span>Baca Selengkapnya</span>
                          <ChevronDown size={15} />
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div
                className="catavor-about-description"
                data-prose-length="short"
                style={{ color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: '1.6', marginTop: '1.25rem', fontStyle: 'italic' }}
              >
                Selamat datang di katalog resmi {settings.store_title || 'kami'}. Jelajahi beragam produk berkualitas terbaik dengan pemesanan langsung melalui WhatsApp.
              </div>
            )}
          </div>

          {/* Card 2: Value Cards */}
          {hasCards && (
            <div className="tablet-bento-card catavor-about-card">
              <div
                className="catavor-about-section-heading"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.5rem' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      backgroundColor: 'var(--primary-glow)',
                      color: 'var(--primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <ShieldCheck size={18} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                      Keunggulan &amp; Standar Layanan
                    </h3>
                  </div>
                </div>
                <span
                  style={{
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    color: 'var(--text-secondary)',
                    padding: '0.2rem 0.6rem',
                    borderRadius: '6px',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                  }}
                >
                  {parsedCards.length} Komitmen
                </span>
              </div>

              <div
                className="catavor-about-values-grid"
                data-card-count={parsedCards.length}
                style={{
                  display: 'grid',
                  gridTemplateColumns: isTabletMini
                    ? '1fr'
                    : analysis.symmetricValueCols === 2
                      ? 'repeat(2, minmax(0, 1fr))'
                      : 'minmax(0, 1fr)',
                  gap: '0.9rem',
                }}
              >
                {parsedCards.map((card: any, idx: number) => (
                  <div key={idx} className="tablet-about-value-card catavor-about-value-card">
                    <div
                      style={{
                        backgroundColor: 'var(--primary-glow)',
                        borderRadius: '0.65rem',
                        width: '42px',
                        height: '42px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        border: '1px solid var(--border-light)',
                        color: 'var(--primary)',
                      }}
                    >
                      {getPremiumIcon(card)}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h4 style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.25rem', marginTop: '0.1rem' }}>
                        {cleanEmoji(card.title || '')}
                      </h4>
                      <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.55 }}>
                        {card.content || card.description || ''}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Optional Disclaimer Card */}
          {settings.about_disclaimer && (
            <div
              className="tablet-bento-card catavor-about-card catavor-about-disclaimer-card"
              style={{
                borderRadius: '0.85rem',
                padding: '1.25rem',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.75rem',
              }}
            >
              <ShieldCheck size={20} color="var(--primary)" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                <strong style={{ color: 'var(--text-primary)', display: 'block', marginBottom: '0.2rem' }}>
                  Ketentuan &amp; Penafian Resmi
                </strong>
                <React.Suspense fallback={<span>{settings.about_disclaimer}</span>}>
                  <FormattedText text={settings.about_disclaimer} />
                </React.Suspense>
              </div>
            </div>
          )}
        </div>

        {/* CONTACT CHANNELS: Self-Balancing 2-Zone Reflow when bio is short + channels are rich */}
        {hasAnyContactChannel && analysis.shouldReflowShortNarrative ? (
          <>
            <div className="catavor-about-contact-col catavor-about-ops-col" style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
              <div className="tablet-bento-card catavor-about-card">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.55rem',
                    borderBottom: '1px solid var(--border-light)',
                    paddingBottom: '1rem',
                    marginBottom: '1.25rem',
                  }}
                >
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      backgroundColor: 'var(--primary-glow)',
                      color: 'var(--primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <MapPin size={18} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                      Operasional &amp; Kontak Langsung
                    </h3>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                      Alamat resmi, jam layanan, dan WhatsApp CS
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                  {hasLocation && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.85rem',
                        padding: '0.95rem 1.1rem',
                        borderRadius: '0.75rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-deep)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '36px',
                          height: '36px',
                          borderRadius: '50%',
                          backgroundColor: 'var(--primary-glow)',
                          color: 'var(--primary)',
                          flexShrink: 0,
                          marginTop: '0.1rem',
                        }}
                      >
                        <MapPin size={17} />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', flex: 1, minWidth: 0 }}>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                          Lokasi / Alamat Resmi
                        </span>
                        <div style={{ fontSize: '0.86rem', color: 'var(--text-primary)', fontWeight: 600, lineHeight: '1.5' }}>
                          <React.Suspense fallback={<span>{settings.about_location || ''}</span>}>
                            <FormattedText text={settings.about_location || ''} />
                          </React.Suspense>
                        </div>
                      </div>
                    </div>
                  )}

                  {hasHours && <OperationalHoursCard rawHours={settings.about_hours} />}
                  {hasWhatsapp && <WhatsAppContactsCard rawWhatsappNumber={settings.whatsapp_number} />}
                </div>
              </div>
            </div>

            <div className="catavor-about-contact-col catavor-about-digital-col" style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
              <div className="tablet-bento-card catavor-about-card">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.55rem',
                    borderBottom: '1px solid var(--border-light)',
                    paddingBottom: '1rem',
                    marginBottom: '1.25rem',
                  }}
                >
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      backgroundColor: 'var(--primary-glow)',
                      color: 'var(--primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Globe size={18} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                      Saluran Resmi &amp; Media Sosial
                    </h3>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                      Website resmi dan jejaring komunikasi terverifikasi
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                  {hasWebsite && (
                    <OfficialWebsiteCard
                      url={settings.official_website}
                      onSafeRedirect={onSafeExternalRedirect}
                    />
                  )}
                  {hasSocial && (
                    <SocialMediaSection
                      rawSocialLinks={analysis.socials}
                      onSafeRedirect={onSafeExternalRedirect}
                      compactGrid={analysis.useCompactSocialGrid}
                      hideDivider={!hasWebsite}
                    />
                  )}
                </div>
              </div>
            </div>
          </>
        ) : (
          /* Standard Balanced 2-Column Right Column */
          <div className="catavor-about-contact-col" style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
            {hasAnyContactChannel && (
              <div className="tablet-bento-card catavor-about-card">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.55rem',
                    borderBottom: '1px solid var(--border-light)',
                    paddingBottom: '1rem',
                    marginBottom: '1.25rem',
                  }}
                >
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      backgroundColor: 'var(--primary-glow)',
                      color: 'var(--primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <MapPin size={18} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                      Saluran Resmi &amp; Kontak
                    </h3>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                      Informasi alamat, jam buka, dan komunikasi
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                  {hasLocation && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.85rem',
                        padding: '0.95rem 1.1rem',
                        borderRadius: '0.75rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-deep)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '36px',
                          height: '36px',
                          borderRadius: '50%',
                          backgroundColor: 'var(--primary-glow)',
                          color: 'var(--primary)',
                          flexShrink: 0,
                          marginTop: '0.1rem',
                        }}
                      >
                        <MapPin size={17} />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', flex: 1, minWidth: 0 }}>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                          Lokasi / Alamat Resmi
                        </span>
                        <div style={{ fontSize: '0.86rem', color: 'var(--text-primary)', fontWeight: 600, lineHeight: '1.5' }}>
                          <React.Suspense fallback={<span>{settings.about_location || ''}</span>}>
                            <FormattedText text={settings.about_location || ''} />
                          </React.Suspense>
                        </div>
                      </div>
                    </div>
                  )}

                  {hasHours && <OperationalHoursCard rawHours={settings.about_hours} />}
                  {hasWhatsapp && <WhatsAppContactsCard rawWhatsappNumber={settings.whatsapp_number} />}
                  {hasWebsite && (
                    <OfficialWebsiteCard
                      url={settings.official_website}
                      onSafeRedirect={onSafeExternalRedirect}
                    />
                  )}
                  {hasSocial && (
                    <SocialMediaSection
                      rawSocialLinks={analysis.socials}
                      onSafeRedirect={onSafeExternalRedirect}
                      compactGrid={analysis.useCompactSocialGrid}
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default TabletStoreAboutView;
