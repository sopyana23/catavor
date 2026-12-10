import React, { useState } from 'react';
import '../../../../shared/theme/storefrontAboutLayouts.css';
import { CheckCircle2, ChevronDown, ChevronUp, MapPin, MessageCircle, MoreVertical, ShieldCheck } from 'lucide-react';
import type { BrandMediaKind } from '../../../../shared/media/brandMediaLightbox';
import { analyzeAboutContent } from '../../../../shared/theme/aboutLayoutIntelligence';
import { useScrollToTopOnNavigation } from '../../../../shared/navigation/scrollToPageTop';
import {
  QRCodeMobileSubPage,
  OperationalHoursCard,
  WhatsAppContactsCard,
  OfficialWebsiteCard,
  SocialMediaSection,
} from './MobileStoreSettingsBuilders';
import { renderAboutIcon } from '../../utils/mobileStoreIcons';
import { FormattedText } from '../FormattedText';

export interface MobileStorefrontAboutTabProps {
  aboutSubView: string;
  setAboutSubView: (v: 'main' | 'qrcode') => void;
  storeSlug: string | null;
  getStoreSlug: () => string | null;
  settings: any;
  storeQuota: any;
  showToast: (msg: string, type?: any) => void;
  storefrontWA: { cleanNumber: string; [key: string]: any };
  resolvedAboutLayout: string;
  isDeferredAboutHero: boolean;
  storeCoverUrl: string;
  coverObjectPosition: string;
  storeDisplayTitle: string;
  canShowStoreActionMenu: boolean;
  setActionMenuData: (v: any) => void;
  openBrandMediaPreview: (kind: BrandMediaKind, rawUrl?: string | null) => void;
  aboutShowcaseHeroRef: React.RefObject<HTMLDivElement | null>;
  aboutProfileHeroRef: React.RefObject<HTMLDivElement | null>;
  handleSafeExternalRedirect: (rawUrl?: string, e?: React.MouseEvent) => void;
}

export const MobileStorefrontAboutTab: React.FC<MobileStorefrontAboutTabProps> = ({
  aboutSubView,
  setAboutSubView,
  storeSlug,
  getStoreSlug,
  settings,
  storeQuota,
  showToast,
  storefrontWA,
  resolvedAboutLayout,
  isDeferredAboutHero,
  storeCoverUrl,
  coverObjectPosition,
  storeDisplayTitle,
  canShowStoreActionMenu,
  setActionMenuData,
  openBrandMediaPreview,
  aboutShowcaseHeroRef,
  aboutProfileHeroRef,
  handleSafeExternalRedirect,
}) => {
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);

  useScrollToTopOnNavigation([storeSlug, aboutSubView], {
    skipInitial: false,
    respectHashOnInitial: false,
  });

  const [prevDescKey, setPrevDescKey] = useState({
    storeSlug,
    aboutDescription: settings.about_description,
  });
  if (
    prevDescKey.storeSlug !== storeSlug ||
    prevDescKey.aboutDescription !== settings.about_description
  ) {
    setPrevDescKey({ storeSlug, aboutDescription: settings.about_description });
    setIsDescriptionExpanded(false);
  }

  if (aboutSubView === 'qrcode') {
    return (
      <QRCodeMobileSubPage
        onBack={() => {
          setAboutSubView('main');
          const slug = storeSlug || getStoreSlug();
          if (slug) {
            window.history.pushState({}, '', `/${slug}/about`);
          }
        }}
        storeSlug={storeSlug || ''}
        storeTitle={settings.store_title}
        storeLogoUrl={settings.store_logo_url}
        storeCoverUrl={settings.store_cover_url}
        storeCoverPosition={settings.store_cover_position}
        storeSlogan={settings.about_slogan || settings.store_slogan}
        aboutDescription={settings.about_description}
        storeTheme={settings.store_theme}
        themeConfig={settings.theme_config}
        plan={settings.plan || storeQuota?.plan?.code}
        customDomain={(settings as any).custom_domain || storeQuota?.custom_domain}
        customDomainStatus={(settings as any).custom_domain_status || storeQuota?.custom_domain_status}
        onToast={showToast}
      />
    );
  }

  const getPremiumIcon = (card: any) => {
    if (card.icon) {
      return renderAboutIcon(card.icon, 20);
    }
    const t = (card.title || '').toLowerCase();
    if (t.includes('sehat') || t.includes('garansi') || t.includes('kesehatan')) {
      return renderAboutIcon('shield', 20);
    }
    if (t.includes('aman') || t.includes('transaksi') || t.includes('bayar') || t.includes('percaya')) {
      return renderAboutIcon('lock', 20);
    }
    if (t.includes('tanya') || t.includes('konsultasi') || t.includes('care') || t.includes('layanan') || t.includes('jual')) {
      return renderAboutIcon('message', 20);
    }
    return renderAboutIcon('compass', 20);
  };

  const cleanEmoji = (text: string) => {
    return text
      .replace(/[\u{1F300}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F900}-\u{1F9FF}\u{1F1E0}-\u{1F1FF}\u{1F191}-\u{1F251}\u{1F004}\u{1F0CF}\u{1F170}-\u{1F171}\u{1F17E}-\u{1F17F}\u{1F18E}\u{3030}\u{2B50}\u{2B55}\u{2934}-\u{2935}\u{2B05}-\u{2B07}\u{2B1B}-\u{2B1C}\u{3297}\u{3299}\u{303D}\u{00A9}\u{00AE}\u{2122}]/gu, '')
      .trim();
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
  const shouldClampDescription = analysis.shouldCollapseOnNarrow;

  const aboutDisplayTitle = hasTitle ? settings.about_title : (settings.store_title || 'Catavor');
  const showAboutShowcaseHero = resolvedAboutLayout === 'showcase';
  const showAboutProfileMoreBtn = Boolean(isDeferredAboutHero && !showAboutShowcaseHero);
  const showAboutShowcaseMoreBtn = Boolean(isDeferredAboutHero && showAboutShowcaseHero);
  const showAboutNarrativeCard = !showAboutShowcaseHero || hasDescription || hasCards || analysis.hasDisclaimer;

  return (
    <div
      className="animate-fade-in catavor-about-page"
      style={{
        marginTop: isDeferredAboutHero ? '0.1rem' : '0.85rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem',
      }}
    >
      {/* Showcase Hero Banner (visible when about_layout === 'showcase') */}
      {(() => {
        const hasAboutCover = Boolean(storeCoverUrl);
        const mobileShowcaseContent = (
          <>
            <div
              className="catavor-about-showcase-brand"
              style={
                hasAboutCover
                  ? {
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      gap: '0.45rem',
                      width: '100%',
                      boxSizing: 'border-box',
                    }
                  : {
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.75rem',
                      width: '100%',
                      paddingRight: showAboutShowcaseMoreBtn && canShowStoreActionMenu ? '3.15rem' : undefined,
                      boxSizing: 'border-box',
                    }
              }
            >
              <div
                className={`catavor-about-logo${settings.store_logo_url ? ' catavor-brand-media-clickable' : ''}`}
                role={settings.store_logo_url ? 'button' : undefined}
                tabIndex={settings.store_logo_url ? 0 : undefined}
                aria-label={settings.store_logo_url ? `Lihat foto profil ${storeDisplayTitle} ukuran penuh` : undefined}
                onClick={settings.store_logo_url ? (e) => { e.stopPropagation(); openBrandMediaPreview('logo', settings.store_logo_url); } : undefined}
                onKeyDown={settings.store_logo_url ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openBrandMediaPreview('logo', settings.store_logo_url);
                  }
                } : undefined}
                style={{ width: '48px', height: '48px', borderRadius: '12px', backgroundColor: 'var(--bg-card)', color: 'var(--primary-strong, var(--primary))', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: '1px solid var(--border-light)', overflow: 'hidden', fontWeight: 800, fontSize: '1.1rem', fontFamily: 'var(--font-heading)' }}
              >
                {settings.store_logo_url ? (
                  <img src={settings.store_logo_url} alt={settings.store_title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <span>{storeDisplayTitle.charAt(0).toUpperCase()}</span>
                )}
              </div>
              <div style={{ minWidth: 0, width: hasAboutCover ? '100%' : undefined, flex: hasAboutCover ? undefined : 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                  {showAboutShowcaseMoreBtn ? (
                    <h1 className="catavor-about-title" style={{ fontSize: '1.22rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, fontFamily: 'var(--font-heading)' }}>
                      {aboutDisplayTitle}
                    </h1>
                  ) : (
                    <h2 className="catavor-about-title" style={{ fontSize: '1.22rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, fontFamily: 'var(--font-heading)' }}>
                      {aboutDisplayTitle}
                    </h2>
                  )}
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', fontSize: '0.64rem', fontWeight: 700, padding: '0.12rem 0.45rem', borderRadius: '999px', backgroundColor: 'var(--bg-card)', color: 'var(--primary-strong, var(--primary))', border: '1px solid var(--border-light)' }}>
                    <CheckCircle2 size={10} /> Resmi
                  </span>
                </div>
                {hasSlogan && (
                  <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0 0', lineHeight: 1.45 }}>
                    {settings.about_slogan}
                  </p>
                )}
              </div>
            </div>
            {hasWhatsapp && (
              <div className="catavor-about-showcase-actions" style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
                <a
                  href={`https://wa.me/${storefrontWA.cleanNumber}?text=${encodeURIComponent(`Halo ${settings.store_title || 'Admin'}, saya ingin bertanya mengenai profil dan layanan di katalog Anda.`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="catavor-about-cta"
                  style={{
                    flex: 1,
                    minHeight: '44px',
                    textDecoration: 'none',
                    padding: '0.6rem 1rem',
                    borderRadius: '10px',
                    backgroundColor: 'var(--primary)',
                    color: 'var(--on-primary, #ffffff)',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.45rem',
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
            ref={aboutShowcaseHeroRef}
            data-mobile-about-hero={showAboutShowcaseMoreBtn ? 'true' : undefined}
            data-has-cover={hasAboutCover ? 'true' : undefined}
            className={`catavor-about-showcase-banner${hasAboutCover ? ' has-store-cover' : ''}`}
            style={{ position: 'relative' }}
          >
            {showAboutShowcaseMoreBtn && canShowStoreActionMenu && (
              <button
                type="button"
                className={`header-more-btn mobile-hero-more-btn${hasAboutCover ? ' mobile-hero-more-btn--on-cover' : ''}`}
                onClick={(e) => { e.stopPropagation(); setActionMenuData({ type: 'store' }); }}
                aria-label="Menu & Opsi Katalog"
                title="Menu & Opsi Katalog"
              >
                <MoreVertical size={18} style={{ color: hasAboutCover ? 'var(--text-primary)' : 'var(--primary)' }} />
              </button>
            )}
            {hasAboutCover ? (
              <>
                <div
                  className="catavor-hero-cover-strip catavor-about-cover-strip catavor-brand-media-clickable"
                  role="button"
                  tabIndex={0}
                  aria-label={`Lihat sampul ${aboutDisplayTitle} ukuran penuh`}
                  onClick={() => openBrandMediaPreview('cover', storeCoverUrl)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openBrandMediaPreview('cover', storeCoverUrl);
                    }
                  }}
                >
                  <img
                    src={storeCoverUrl}
                    alt={`Sampul ${aboutDisplayTitle}`}
                    style={{ objectPosition: coverObjectPosition }}
                  />
                </div>
                <div className="catavor-about-showcase-body">
                  {mobileShowcaseContent}
                </div>
              </>
            ) : (
              mobileShowcaseContent
            )}
          </div>
        );
      })()}

      {/* Dynamic About Layout Grid (bento | editorial | showcase | compact) */}
      <div className="catavor-about-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '1rem', width: '100%', minWidth: 0 }}>
        {/* Narrative & Value Cards Column */}
        {showAboutNarrativeCard && (
          <div
            className="glass-panel mobile-about-shell catavor-about-narrative-col"
            style={{ position: 'relative', padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '1.15rem', minWidth: 0, boxSizing: 'border-box', overflowWrap: 'break-word' }}
          >
            {showAboutProfileMoreBtn && canShowStoreActionMenu && (
              <button
                type="button"
                className="header-more-btn mobile-hero-more-btn"
                onClick={() => setActionMenuData({ type: 'store' })}
                aria-label="Menu & Opsi Katalog"
                title="Menu & Opsi Katalog"
              >
                <MoreVertical size={18} style={{ color: 'var(--primary)' }} />
              </button>
            )}

            {/* Profile Hero Header */}
            <div
              ref={aboutProfileHeroRef}
              data-mobile-about-hero={showAboutProfileMoreBtn ? 'true' : undefined}
              className={`catavor-about-profile-header catavor-about-profile-header--duplicate ${showAboutProfileMoreBtn && resolvedAboutLayout === 'bento' ? 'catavor-about-profile-header--has-more-btn' : ''}`}
              style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}
            >
              <div
                className={`catavor-about-logo${settings.store_logo_url ? ' catavor-brand-media-clickable' : ''}`}
                role={settings.store_logo_url ? 'button' : undefined}
                tabIndex={settings.store_logo_url ? 0 : undefined}
                aria-label={settings.store_logo_url ? `Lihat foto profil ${storeDisplayTitle} ukuran penuh` : undefined}
                onClick={settings.store_logo_url ? () => openBrandMediaPreview('logo', settings.store_logo_url) : undefined}
                onKeyDown={settings.store_logo_url ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openBrandMediaPreview('logo', settings.store_logo_url);
                  }
                } : undefined}
                style={{ backgroundColor: 'var(--primary-glow)', color: 'var(--primary-strong, var(--primary))', borderRadius: '50%', width: '44px', height: '44px', display: 'flex', alignItems: 'center', flexShrink: 0, justifyContent: 'center', border: '1px solid var(--border-light)', overflow: 'hidden', fontWeight: 800, fontSize: '1.08rem', fontFamily: 'var(--font-heading)' }}
              >
                {settings.store_logo_url ? (
                  <img src={settings.store_logo_url} alt={settings.store_title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <span>{storeDisplayTitle.charAt(0).toUpperCase()}</span>
                )}
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="catavor-about-title-row" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                  {showAboutProfileMoreBtn ? (
                    <h1 className="catavor-about-title" style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, fontFamily: 'var(--font-heading)', wordBreak: 'break-word' }}>
                      {aboutDisplayTitle}
                    </h1>
                  ) : (
                    <h2 className="catavor-about-title" style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, fontFamily: 'var(--font-heading)', wordBreak: 'break-word' }}>
                      {aboutDisplayTitle}
                    </h2>
                  )}
                </div>
                {hasSlogan && (
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: 0, marginTop: '0.15rem' }}>
                    {settings.about_slogan}
                  </p>
                )}
              </div>
            </div>

            {/* Profile Description (100% Hidden if empty; Progressive Disclosure on long prose) */}
            {hasDescription && (
              <div>
                <div
                  className={`catavor-about-description catavor-about-desc-collapsible${shouldClampDescription && !isDescriptionExpanded ? ' is-collapsed' : ''}`}
                  data-prose-length={analysis.isLongEditorialProse ? 'long' : 'short'}
                  style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', lineHeight: '1.6', margin: 0 }}
                >
                  <FormattedText text={settings.about_description || ''} />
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
            )}

            {/* Value Cards (100% Hidden if empty) */}
            {hasCards && (
              <div className="catavor-about-values-grid" data-card-count={parsedCards.length} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.2rem' }}>
                {parsedCards.map((card: any, idx: number) => (
                  <div key={idx} className="glass-panel mobile-about-value-card catavor-about-value-card" style={{ padding: '1rem', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', display: 'flex', gap: '0.85rem', alignItems: 'flex-start' }}>
                    <div style={{ backgroundColor: 'var(--primary-glow)', borderRadius: '0.5rem', width: '38px', height: '38px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: '1px solid var(--border-light)', color: 'var(--primary)' }}>
                      {getPremiumIcon(card)}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h4 style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.2rem', marginTop: '0.1rem' }}>{cleanEmoji(card.title)}</h4>
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.45 }}>{card.content}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Optional Disclaimer (Parity with Desktop & Tablet) */}
            {analysis.hasDisclaimer && (
              <div
                style={{
                  backgroundColor: 'var(--primary-glow)',
                  borderRadius: '0.75rem',
                  border: '1px solid var(--border-light)',
                  padding: '0.9rem 1rem',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.65rem',
                }}
              >
                <ShieldCheck size={17} style={{ color: 'var(--primary)', flexShrink: 0, marginTop: '2px' }} />
                <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                  <strong style={{ color: 'var(--text-primary)', display: 'block', marginBottom: '0.15rem' }}>
                    Ketentuan &amp; Penafian Resmi
                  </strong>
                  <FormattedText text={settings.about_disclaimer || ''} />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Hubungi Kami Section (reorders to TOP automatically in 'compact' Contact-First layout!) */}
        {hasAnyContactChannel && (
          <div className="glass-panel mobile-about-shell catavor-about-contact-col" style={{ padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '0.9rem', minWidth: 0, boxSizing: 'border-box' }}>
            <h3 className="catavor-about-section-heading" style={{ fontSize: '0.96rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, textAlign: 'center', letterSpacing: '0.02em', textTransform: 'uppercase', opacity: 0.9 }}>
              Hubungi Kami
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {/* Lokasi (100% Hidden if empty - no fallback) */}
              {hasLocation && (
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem', padding: '0.75rem 1rem', borderRadius: '0.5rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '50%', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', flexShrink: 0, marginTop: '0.1rem' }}>
                    <MapPin size={16} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', flex: 1, minWidth: 0 }}>
                    <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.02em' }}>Lokasi / Alamat Resmi</span>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-primary)', fontWeight: 600, lineHeight: '1.45' }}>
                      <FormattedText text={settings.about_location || ''} />
                    </div>
                  </div>
                </div>
              )}

              {/* Jam Operasional */}
              {hasHours && <OperationalHoursCard rawHours={settings.about_hours} />}

              {/* WhatsApp Contacts */}
              {hasWhatsapp && <WhatsAppContactsCard rawWhatsappNumber={settings.whatsapp_number} />}

              {/* Official Website */}
              {hasWebsite && <OfficialWebsiteCard url={settings.official_website} onSafeRedirect={handleSafeExternalRedirect} />}

              {/* Social Media Section */}
              {hasSocial && (
                <SocialMediaSection
                  rawSocialLinks={analysis.socials}
                  onSafeRedirect={handleSafeExternalRedirect}
                  compactGrid={analysis.useCompactSocialGrid}
                />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MobileStorefrontAboutTab;
