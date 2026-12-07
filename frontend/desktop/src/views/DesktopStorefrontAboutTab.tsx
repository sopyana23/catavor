import React from 'react';
import { buildPublicStorePath } from '../../../shared/custom-domain/hostContext';
import { resolveCoverObjectPosition } from '../../../shared/theme/storefrontThemeStudio';
import { FormattedText } from '../components/FormattedText';
import { OfficialWebsiteCard, OperationalHoursCard, SocialMediaSection, WhatsAppContactsCard } from '../components/StorefrontAboutCards';
import { buildWALink, renderAboutIcon } from '../constants/catalogDomainConstants';
import { smartBack } from '../utils/navigation';
import { ArrowLeft, CheckCircle2, Info, MapPin, MessageCircle, Share2, ShieldCheck } from 'lucide-react';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface DesktopStorefrontAboutTabProps {
  getStoreSlug: () => string | null;
  handleSafeExternalRedirect: any;
  handleShareStore: any;
  setActivePublicTab: FlexibleSetter;
  settings: any;
  storeSlug: any;
  storefrontWA: any;
  totalCatalogItemsCount: any;
}

export const DesktopStorefrontAboutTab: React.FC<DesktopStorefrontAboutTabProps> = ({
  getStoreSlug,
  handleSafeExternalRedirect,
  handleShareStore,
  setActivePublicTab,
  settings,
  storeSlug,
  storefrontWA,
  totalCatalogItemsCount
}) => {
  return (
    ((
            /* PUBLIC ABOUT US PAGE (DESKTOP - 100% DYNAMIC VISIBILITY) */
            (() => {
              const parsedCards = (() => {
                try {
                  return settings.about_cards ? JSON.parse(settings.about_cards) : [];
                } catch (e) {
                  return [];
                }
              })();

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
              const hasDescription = Boolean(settings.about_description && settings.about_description.trim());
              const hasCards = Array.isArray(parsedCards) && parsedCards.length > 0;

              const parsedSocial = (() => {
                try {
                  return settings.social_links ? (typeof settings.social_links === 'string' ? JSON.parse(settings.social_links) : settings.social_links) : [];
                } catch (e) {
                  return [];
                }
              })();

              const hasLocation = Boolean(settings.about_location && settings.about_location.trim());
              const hasHours = Boolean(settings.show_hours === true);
              const hasWhatsapp = Boolean(storefrontWA.cleanNumber);
              const hasWebsite = Boolean(settings.official_website && settings.official_website.trim());
              const hasSocial = Array.isArray(parsedSocial) && parsedSocial.length > 0;
              const hasAnyContactChannel = hasLocation || hasHours || hasWhatsapp || hasWebsite || hasSocial;

              return (
                <div className="animate-fade-in catavor-about-page" style={{ width: '100%', margin: '1.75rem 0 3rem 0', padding: 0 }}>
                  {/* Top Navigation & Action Bar */}
                  <div className="catavor-about-topbar" style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.85rem 1.25rem',
                    borderRadius: '12px',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-light)',
                    marginBottom: '1.5rem',
                    boxShadow: '0 2px 8px -2px rgba(0, 0, 0, 0.04)',
                    gap: '1rem',
                    flexWrap: 'wrap'
                  }}>
                    {/* Left: Back Button & Breadcrumbs */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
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
                        className="btn-secondary"
                        style={{
                          padding: '0.5rem 1rem',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          borderRadius: '8px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                          cursor: 'pointer'
                        }}
                        title="Kembali ke Daftar Katalog Produk"
                      >
                        <ArrowLeft size={15} />
                        <span>Kembali ke Katalog ({totalCatalogItemsCount} Item)</span>
                      </button>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Katalog</span>
                        <span>/</span>
                        <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{settings.store_title || 'Katalog'}</span>
                        <span>/</span>
                        <span style={{ fontWeight: 700, color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                          <Info size={13} /> Tentang Kami
                        </span>
                      </div>
                    </div>

                    {/* Right: Quick Action CTAs */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      {storefrontWA.cleanNumber && (
                        <a
                          href={buildWALink(storefrontWA.cleanNumber, `Halo ${settings.store_title || 'Admin'}, saya ingin bertanya mengenai profil dan layanan di katalog Anda.`)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-primary catavor-about-cta"
                          style={{
                            textDecoration: 'none',
                            padding: '0.5rem 1.1rem',
                            fontSize: '0.82rem',
                            borderRadius: '8px',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            backgroundColor: 'var(--primary)',
                            borderColor: 'var(--primary)',
                            color: 'var(--on-primary, #ffffff)',
                            boxShadow: '0 2px 8px var(--primary-glow)'
                          }}
                        >
                          <MessageCircle size={15} />
                          <span>Hubungi Penjual</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={handleShareStore}
                        className="btn-secondary"
                        style={{
                          padding: '0.5rem 1rem',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          borderRadius: '8px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                          cursor: 'pointer'
                        }}
                        title="Bagikan Tautan Profil & QR Katalog"
                      >
                        <Share2 size={15} style={{ color: 'var(--primary)' }} />
                        <span>Bagikan Profil</span>
                      </button>
                    </div>
                  </div>

                  {/* Showcase Hero Banner (visible when about_layout === 'showcase') */}
                  {(() => {
                    const aboutCoverUrl = (settings?.store_cover_url || '').trim();
                    const hasAboutCover = Boolean(aboutCoverUrl);
                    const aboutCoverPos = resolveCoverObjectPosition(settings?.store_cover_position);
                    const showcaseContent = (
                      <>
                        <div className="catavor-about-showcase-brand" style={{ display: 'flex', alignItems: hasAboutCover ? 'flex-start' : 'center', gap: '1.1rem', flex: 1, minWidth: '240px' }}>
                          <div className="catavor-about-logo" style={{ width: '64px', height: '64px', borderRadius: '14px', backgroundColor: 'var(--bg-card)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: '1px solid var(--border-light)', overflow: 'hidden' }}>
                            {settings.store_logo_url ? (
                              <img src={settings.store_logo_url} alt={settings.store_title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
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
                        <div className="catavor-about-showcase-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                          {storefrontWA.cleanNumber && (
                            <a
                              href={buildWALink(storefrontWA.cleanNumber, `Halo ${settings.store_title || 'Admin'}, saya ingin bertanya mengenai profil dan layanan di katalog Anda.`)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-primary catavor-about-cta"
                              style={{
                                textDecoration: 'none',
                                padding: '0.6rem 1.2rem',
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
                          )}
                          <button
                            type="button"
                            onClick={handleShareStore}
                            className="btn-secondary catavor-about-cta"
                            style={{
                              padding: '0.6rem 1.05rem',
                              fontSize: '0.84rem',
                              fontWeight: 700,
                              borderRadius: '10px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.45rem',
                              cursor: 'pointer'
                            }}
                          >
                            <Share2 size={15} style={{ color: 'var(--primary)' }} />
                            <span>Bagikan</span>
                          </button>
                        </div>
                      </>
                    );

                    return (
                      <div
                        className={`catavor-about-showcase-banner${hasAboutCover ? ' has-store-cover' : ''}`}
                        data-has-cover={hasAboutCover ? 'true' : undefined}
                      >
                        {hasAboutCover ? (
                          <>
                            <div className="catavor-hero-cover-strip catavor-about-cover-strip">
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
                  <div className="desktop-about-bento catavor-about-grid">
                    {/* LEFT COLUMN: Narrative & Value Cards */}
                    <div className="catavor-about-narrative-col" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                      {/* Card 1: Profil & Cerita Toko */}
                      <div className="desktop-bento-card catavor-about-card">
                        <div className="catavor-about-profile-header catavor-about-profile-header--duplicate" style={{ display: 'flex', alignItems: 'center', gap: '1rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '1.25rem' }}>
                          <div className="catavor-about-logo" style={{ width: '48px', height: '48px', borderRadius: '12px', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: '1px solid var(--border-light)', overflow: 'hidden' }}>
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
                          <div className="catavor-about-description" style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: '1.75', marginTop: '1.25rem' }}>
                            <FormattedText text={settings.about_description || ''} />
                          </div>
                        ) : (
                          <div className="catavor-about-description" style={{ color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: '1.6', marginTop: '1.25rem', fontStyle: 'italic' }}>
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

                          <div className="catavor-about-values-grid" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                            {parsedCards.map((card: any, idx: number) => (
                              <div key={idx} className="desktop-about-value-card catavor-about-value-card">
                                <div style={{ backgroundColor: 'var(--primary-glow)', borderRadius: '0.65rem', width: '42px', height: '42px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: '1px solid var(--border-light)', color: 'var(--primary)' }}>
                                  {getPremiumIcon(card)}
                                </div>
                                <div style={{ flex: 1 }}>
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
                    </div>

                    {/* RIGHT COLUMN: Official Channels & Quick Actions */}
                    <div className="catavor-about-contact-col" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                      {/* Card: Saluran Resmi & Kontak */}
                      {hasAnyContactChannel && (
                        <div className="desktop-bento-card catavor-about-card">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '1rem', marginBottom: '1.25rem' }}>
                            <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <MapPin size={18} />
                            </div>
                            <div>
                              <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                                Saluran Resmi & Kontak
                              </h3>
                              <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                                Informasi alamat, jam buka, dan komunikasi
                              </span>
                            </div>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                            {/* Lokasi / Alamat */}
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

                            {/* Jam Operasional */}
                            {hasHours && <OperationalHoursCard rawHours={settings.about_hours} />}

                            {/* WhatsApp Contacts */}
                            {hasWhatsapp && <WhatsAppContactsCard rawWhatsappNumber={settings.whatsapp_number} />}

                            {/* Official Website */}
                            {hasWebsite && <OfficialWebsiteCard url={settings.official_website} />}

                            {/* Social Media Section */}
                            {hasSocial && <SocialMediaSection rawSocialLinks={settings.social_links} onSafeRedirect={handleSafeExternalRedirect} />}
                          </div>
                        </div>
                      )}

                    </div>
                  </div>
                </div>
              );
            })()
          ))
  );
};
