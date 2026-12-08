import React from 'react';
import '../styles/storefrontAbout.css';
import '../../../shared/theme/storefrontAboutLayouts.css';
import { buildPublicStorePath } from '../../../shared/custom-domain/hostContext';
import { useScrollToTopOnNavigation } from '../../../shared/navigation/scrollToPageTop';
import { analyzeAboutContent } from '../../../shared/theme/aboutLayoutIntelligence';
import { resolveCoverObjectPosition } from '../../../shared/theme/storefrontThemeStudio';
import { FormattedText } from '../components/FormattedText';
import { OfficialWebsiteCard, OperationalHoursCard, SocialMediaSection, WhatsAppContactsCard } from '../components/StorefrontAboutCards';
import { buildWALink, renderAboutIcon } from '../constants/catalogDomainConstants';
import { smartBack } from '../utils/navigation';
import { ArrowLeft, CheckCircle2, Globe, Info, MapPin, MessageCircle, ShieldCheck } from 'lucide-react';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface DesktopStorefrontAboutTabProps {
  getStoreSlug: () => string | null;
  handleSafeExternalRedirect: any;
  handleShareStore: any;
  onPreviewBrandMedia?: (kind: 'logo' | 'cover', url?: string | null) => void;
  setActivePublicTab: FlexibleSetter;
  settings: any;
  storeSlug: any;
  storefrontWA: any;
}

export const DesktopStorefrontAboutTab: React.FC<DesktopStorefrontAboutTabProps> = ({
  getStoreSlug,
  handleSafeExternalRedirect,
  onPreviewBrandMedia,
  setActivePublicTab,
  settings,
  storeSlug,
  storefrontWA
}) => {
  useScrollToTopOnNavigation([storeSlug], {
    skipInitial: false,
    respectHashOnInitial: false,
  });

  return (
    ((
            /* PUBLIC ABOUT US PAGE (DESKTOP - 100% DYNAMIC VISIBILITY) */
            (() => {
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

              const cleanEmoji = (text: string) => {
                return text.replace(/[\u{1F300}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F900}-\u{1F9FF}\u{1F1E0}-\u{1F1FF}\u{1F191}-\u{1F251}\u{1F004}\u{1F0CF}\u{1F170}-\u{1F171}\u{1F17E}-\u{1F17F}\u{1F18E}\u{3030}\u{2B50}\u{2B55}\u{2934}-\u{2935}\u{2B05}-\u{2B07}\u{2B1B}-\u{2B1C}\u{3297}\u{3299}\u{303D}\u{00A9}\u{00AE}\u{2122}]/gu, '').trim();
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

              return (
                <div className="animate-fade-in catavor-about-page" style={{ width: '100%', margin: '1.25rem 0 2rem 0', padding: 0 }}>
                  {/* Borderless Inline Back Navigation & Breadcrumb */}
                  <nav aria-label="Navigasi Tentang Kami" className="catavor-about-topbar">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => {
                          const slug = storeSlug || getStoreSlug() || '';
                          smartBack(() => {
                            setActivePublicTab('catalog');
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                            if (slug) {
                              window.history.replaceState({}, '', buildPublicStorePath(slug));
                            }
                          });
                        }}
                        className="catavor-about-back-btn"
                        title="Kembali ke Daftar Katalog Produk"
                      >
                        <ArrowLeft size={15} />
                        <span>Kembali ke Katalog</span>
                      </button>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Katalog</span>
                        <span aria-hidden="true">/</span>
                        <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{settings.store_title || 'Katalog'}</span>
                        <span aria-hidden="true">/</span>
                        <span style={{ fontWeight: 700, color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                          <Info size={13} /> Tentang Kami
                        </span>
                      </div>
                    </div>
                  </nav>

                  {/* Showcase Hero Banner (visible when about_layout === 'showcase') */}
                  {(() => {
                    const aboutCoverUrl = (settings?.store_cover_url || '').trim();
                    const hasAboutCover = Boolean(aboutCoverUrl);
                    const aboutLogoUrl = (settings?.store_logo_url || '').trim();
                    const hasAboutLogo = Boolean(aboutLogoUrl);
                    const aboutCoverPos = resolveCoverObjectPosition(settings?.store_cover_position);
                    const canPreviewLogo = Boolean(hasAboutLogo && onPreviewBrandMedia);
                    const canPreviewCover = Boolean(hasAboutCover && onPreviewBrandMedia);
                    const showcaseContent = (
                      <>
                        <div className="catavor-about-showcase-brand" style={{ display: 'flex', alignItems: hasAboutCover ? 'flex-start' : 'center', gap: '1.1rem', flex: 1, minWidth: '240px' }}>
                          <div
                            className={`catavor-about-logo${canPreviewLogo ? ' catavor-brand-media-clickable' : ''}`}
                            role={canPreviewLogo ? 'button' : undefined}
                            tabIndex={canPreviewLogo ? 0 : undefined}
                            aria-label={canPreviewLogo ? `Lihat foto profil ${settings.store_title || 'Katalog Resmi'} ukuran penuh` : undefined}
                            onClick={canPreviewLogo ? (e) => { e.stopPropagation(); onPreviewBrandMedia?.('logo', aboutLogoUrl); } : undefined}
                            onKeyDown={canPreviewLogo ? (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onPreviewBrandMedia?.('logo', aboutLogoUrl);
                              }
                            } : undefined}
                            style={{ width: '64px', height: '64px', borderRadius: '14px', backgroundColor: 'var(--bg-card)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: '1px solid var(--border-light)', overflow: 'hidden' }}
                          >
                            {hasAboutLogo ? (
                              <img src={aboutLogoUrl} alt={settings.store_title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                              <Info size={28} />
                            )}
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div className="catavor-about-title-row" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                              <h2 className="catavor-about-title" style={{ fontSize: '1.55rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, fontFamily: 'var(--font-heading)' }}>
                                {hasTitle ? settings.about_title : `Tentang ${settings.store_title || 'Catavor'}`}
                              </h2>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.72rem', fontWeight: 700, padding: '0.16rem 0.52rem', borderRadius: '999px', backgroundColor: 'var(--bg-card)', color: 'var(--primary)', border: '1px solid var(--border-light)' }}>
                                <CheckCircle2 size={12} /> Resmi
                              </span>
                            </div>
                            {hasSlogan && (
                              <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', margin: '0.3rem 0 0 0', lineHeight: 1.5 }}>
                                {settings.about_slogan}
                              </p>
                            )}
                          </div>
                        </div>
                        {storefrontWA.cleanNumber && (
                          <div className="catavor-about-showcase-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                            <a
                              href={buildWALink(storefrontWA.cleanNumber, `Halo ${settings.store_title || 'Admin'}, saya ingin bertanya mengenai profil dan layanan di katalog Anda.`)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-primary catavor-about-cta"
                              style={{
                                textDecoration: 'none',
                                padding: '0.6rem 1.25rem',
                                fontSize: '0.84rem',
                                borderRadius: '10px',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.45rem',
                                backgroundColor: 'var(--primary)',
                                borderColor: 'var(--primary)',
                                color: 'var(--on-primary, #ffffff)',
                              }}
                            >
                              <MessageCircle size={15} />
                              <span>Hubungi Penjual</span>
                            </a>
                          </div>
                        )}
                      </>
                    );

                    return (
                      <div
                        className={`catavor-about-showcase-banner${hasAboutCover ? ' has-store-cover' : ''}`}
                        data-has-cover={hasAboutCover ? 'true' : undefined}
                      >
                        {hasAboutCover ? (
                          <>
                            <div
                              className={`catavor-hero-cover-strip catavor-about-cover-strip${canPreviewCover ? ' catavor-brand-media-clickable' : ''}`}
                              role={canPreviewCover ? 'button' : undefined}
                              tabIndex={canPreviewCover ? 0 : undefined}
                              aria-label={canPreviewCover ? `Lihat sampul ${settings.store_title || 'Tentang Kami'} ukuran penuh` : undefined}
                              onClick={canPreviewCover ? () => onPreviewBrandMedia?.('cover', aboutCoverUrl) : undefined}
                              onKeyDown={canPreviewCover ? (e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  onPreviewBrandMedia?.('cover', aboutCoverUrl);
                                }
                              } : undefined}
                            >
                              <img
                                src={aboutCoverUrl}
                                alt={`Sampul ${settings.store_title || 'Tentang Kami'}`}
                                style={{ objectPosition: aboutCoverPos }}
                              />
                            </div>
                            <div className="catavor-about-showcase-body">
                              {showcaseContent}
                            </div>
                          </>
                        ) : (
                          showcaseContent
                        )}
                      </div>
                    );
                  })()}

                  {/* Dynamic About Layout Grid (bento | editorial | showcase | compact) */}
                  <div
                    className="desktop-about-bento catavor-about-grid"
                    data-about-flow={analysis.shouldReflowShortNarrative ? 'reflow-short' : 'standard'}
                  >
                    {/* LEFT COLUMN: Narrative & Value Cards */}
                    <div className="catavor-about-narrative-col" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                      {/* Card 1: Profil & Cerita Toko */}
                      <div className="desktop-bento-card catavor-about-card">
                        <div className="catavor-about-profile-header catavor-about-profile-header--duplicate" style={{ display: 'flex', alignItems: 'center', gap: '1rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '1.25rem' }}>
                          <div
                            className={`catavor-about-logo${(settings.store_logo_url && onPreviewBrandMedia) ? ' catavor-brand-media-clickable' : ''}`}
                            role={(settings.store_logo_url && onPreviewBrandMedia) ? 'button' : undefined}
                            tabIndex={(settings.store_logo_url && onPreviewBrandMedia) ? 0 : undefined}
                            aria-label={(settings.store_logo_url && onPreviewBrandMedia) ? `Lihat foto profil ${settings.store_title || 'Katalog Resmi'} ukuran penuh` : undefined}
                            onClick={(settings.store_logo_url && onPreviewBrandMedia) ? () => onPreviewBrandMedia('logo', settings.store_logo_url) : undefined}
                            onKeyDown={(settings.store_logo_url && onPreviewBrandMedia) ? (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onPreviewBrandMedia('logo', settings.store_logo_url);
                              }
                            } : undefined}
                            style={{ width: '48px', height: '48px', borderRadius: '12px', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: '1px solid var(--border-light)', overflow: 'hidden' }}
                          >
                            {settings.store_logo_url ? (
                              <img src={settings.store_logo_url} alt={settings.store_title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                              <Info size={24} />
                            )}
                          </div>
                          <div>
                            <div className="catavor-about-title-row" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <h2 className="catavor-about-title" style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, fontFamily: 'var(--font-heading)' }}>
                                {hasTitle ? settings.about_title : `Tentang ${settings.store_title || 'Catavor'}`}
                              </h2>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.72rem', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: '999px', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', border: '1px solid var(--border-light)' }}>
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

                        {/* Description */}
                        {hasDescription ? (
                          <div
                            className="catavor-about-description"
                            data-prose-length={analysis.isLongEditorialProse ? 'long' : 'short'}
                            style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: '1.75', marginTop: '1.25rem' }}
                          >
                            <FormattedText text={settings.about_description || ''} />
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

                      {/* Card 2: Value Cards (Why Choose Us) */}
                      {hasCards && (
                        <div className="desktop-bento-card catavor-about-card">
                          <div className="catavor-about-section-heading" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', gap: '0.75rem', flexWrap: 'wrap' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                              <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <ShieldCheck size={18} />
                              </div>
                              <div>
                                <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                                  Keunggulan & Standar Layanan
                                </h3>
                              </div>
                            </div>
                            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-secondary)', padding: '0.2rem 0.6rem', borderRadius: '6px', backgroundColor: 'var(--bg-card-hover)', border: '1px solid var(--border-light)' }}>
                              {parsedCards.length} Komitmen
                            </span>
                          </div>

                          <div
                            className="catavor-about-values-grid"
                            data-card-count={parsedCards.length}
                            style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}
                          >
                            {parsedCards.map((card: any, idx: number) => (
                              <div key={idx} className="desktop-about-value-card catavor-about-value-card">
                                <div style={{ backgroundColor: 'var(--primary-glow)', borderRadius: '0.65rem', width: '42px', height: '42px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: '1px solid var(--border-light)', color: 'var(--primary)' }}>
                                  {getPremiumIcon(card)}
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <h4 style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.25rem', marginTop: '0.1rem' }}>
                                    {cleanEmoji(card.title)}
                                  </h4>
                                  <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.55 }}>
                                    {card.content}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Optional Disclaimer Card (Parity with Tablet) */}
                      {analysis.hasDisclaimer && (
                        <div
                          className="catavor-about-card"
                          style={{
                            backgroundColor: 'var(--primary-glow)',
                            borderRadius: '0.95rem',
                            border: '1px solid var(--border-light)',
                            padding: '1.25rem 1.4rem',
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.75rem',
                          }}
                        >
                          <ShieldCheck size={20} style={{ color: 'var(--primary)', flexShrink: 0, marginTop: '2px' }} />
                          <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                            <strong style={{ color: 'var(--text-primary)', display: 'block', marginBottom: '0.2rem' }}>
                              Ketentuan &amp; Penafian Resmi
                            </strong>
                            <FormattedText text={settings.about_disclaimer || ''} />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* CONTACT CHANNELS: Self-Balancing 2-Zone Reflow when bio is short + channels are rich */}
                    {hasAnyContactChannel && analysis.shouldReflowShortNarrative ? (
                      <>
                        {/* Zone A: Operasional & Kontak Langsung */}
                        <div className="catavor-about-contact-col catavor-about-ops-col" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                          <div className="desktop-bento-card catavor-about-card">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '1rem', marginBottom: '1.25rem' }}>
                              <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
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
                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem', padding: '0.95rem 1.1rem', borderRadius: '0.75rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card-hover)' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '50%', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', flexShrink: 0, marginTop: '0.1rem' }}>
                                    <MapPin size={17} />
                                  </div>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', flex: 1, minWidth: 0 }}>
                                    <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                                      Lokasi / Alamat Resmi
                                    </span>
                                    <div style={{ fontSize: '0.86rem', color: 'var(--text-primary)', fontWeight: 600, lineHeight: '1.5' }}>
                                      <FormattedText text={settings.about_location || ''} />
                                    </div>
                                  </div>
                                </div>
                              )}
                              {hasHours && <OperationalHoursCard rawHours={settings.about_hours} />}
                              {hasWhatsapp && <WhatsAppContactsCard rawWhatsappNumber={settings.whatsapp_number} />}
                            </div>
                          </div>
                        </div>

                        {/* Zone B: Ekosistem & Saluran Digital */}
                        <div className="catavor-about-contact-col catavor-about-digital-col" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                          <div className="desktop-bento-card catavor-about-card">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '1rem', marginBottom: '1.25rem' }}>
                              <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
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
                              {hasWebsite && <OfficialWebsiteCard url={settings.official_website} onSafeRedirect={handleSafeExternalRedirect} />}
                              {hasSocial && (
                                <SocialMediaSection
                                  rawSocialLinks={analysis.socials}
                                  onSafeRedirect={handleSafeExternalRedirect}
                                  compactGrid={analysis.useCompactSocialGrid}
                                  hideDivider={!hasWebsite}
                                />
                              )}
                            </div>
                          </div>
                        </div>
                      </>
                    ) : (
                      /* Standard Balanced 2-Column Right Rail (with compact social grid when >= 3 links) */
                      <div className="catavor-about-contact-col" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                        {hasAnyContactChannel && (
                          <div className="desktop-bento-card catavor-about-card">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '1rem', marginBottom: '1.25rem' }}>
                              <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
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
                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem', padding: '0.95rem 1.1rem', borderRadius: '0.75rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card-hover)' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '50%', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', flexShrink: 0, marginTop: '0.1rem' }}>
                                    <MapPin size={17} />
                                  </div>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', flex: 1, minWidth: 0 }}>
                                    <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                                      Lokasi / Alamat Resmi
                                    </span>
                                    <div style={{ fontSize: '0.86rem', color: 'var(--text-primary)', fontWeight: 600, lineHeight: '1.5' }}>
                                      <FormattedText text={settings.about_location || ''} />
                                    </div>
                                  </div>
                                </div>
                              )}

                              {hasHours && <OperationalHoursCard rawHours={settings.about_hours} />}
                              {hasWhatsapp && <WhatsAppContactsCard rawWhatsappNumber={settings.whatsapp_number} />}
                              {hasWebsite && <OfficialWebsiteCard url={settings.official_website} onSafeRedirect={handleSafeExternalRedirect} />}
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
                    )}
                  </div>
                </div>
              );
            })()
          ))
  );
};
