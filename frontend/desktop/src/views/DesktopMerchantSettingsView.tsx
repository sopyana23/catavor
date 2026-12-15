import React from 'react';
import { CatalogFieldError } from '../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../shared/catalog/catalogFieldValidationStyles';
import { validateOfficialWebsiteField, validateSocialUrlField } from '../../../shared/validation/commonFormValidation';
import { CustomDomainSettingsPanel } from '../../../shared/custom-domain/CustomDomainSettingsPanel';
import { SharedTimezonePicker } from '../../../shared/timezone/SharedTimezonePicker';
import { DEFAULT_TIMEZONE } from '../../../shared/timezone/timezoneHelpers';
import { revokePendingBlobUrl, visibleImageUrlValue } from '../../../shared/upload/deferredImageUpload';
import { SharedThemeStudioPanel, type ThemeStudioFocusRequest } from '../../../shared/theme/SharedThemeStudioPanel';
import { SharedAboutLayoutSummaryCard } from '../../../shared/theme/SharedAboutPagePreview';
import { SharedStoreCoverField } from '../../../shared/theme/SharedStoreCoverField';
import { VerifiedBadgeStatusCard } from '../../../shared/subscription/VerifiedBadgeStatusCard';
import { DesktopCustomSelect } from '../components/DesktopCustomSelect';
import { DesktopCustomDomainGuidePanel } from '../components/DesktopCustomDomainGuidePanel';
import { DesktopSettingsLivePreview } from '../components/DesktopSettingsLivePreview';
import { LazyRichTextarea as RichTextarea } from '../components/LazyRichTextarea';
import { OperationalHoursBuilder, WhatsAppContactsManager } from '../components/StoreSettingsBuilders';
import { ABOUT_ICONS_OPTIONS, renderSocialIcon, SOCIAL_MEDIA_OPTIONS } from '../constants/catalogDomainConstants';
import { API_BASE } from '../utils/apiClient';
import { AlertTriangle, Check, Globe, Loader, Lock, MessageCircle, Palette, Plus, Save, Share2, SlidersHorizontal, Sparkles, Store, Trash2 } from 'lucide-react';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface DesktopMerchantSettingsViewProps {
  authFetch: any;
  fetchMyQuota: (...args: any[]) => any;
  handleCoverUpload: any;
  handleLogoUpload: any;
  handleSettingsSave: any;
  handleThemeSelect: any;
  isUserNavRef: any;
  coverUploading: any;
  logoUploading: any;
  pendingStoreCover: any;
  pendingStoreLogo: any;
  setPendingStoreCover: FlexibleSetter;
  setPendingStoreLogo: FlexibleSetter;
  setSettingsFieldErrors: FlexibleSetter;
  setSettingsForm: FlexibleSetter;
  setSettingsSlug: FlexibleSetter;
  setSettingsSubTab: (sub: 'general' | 'contact' | 'about' | 'theme' | 'domain') => void;
  setShowSlugConfirmModal: FlexibleSetter;
  setShowSubscriptionModal: FlexibleSetter;
  settings: any;
  settingsFieldErrors: any;
  settingsForm: any;
  settingsLoading: any;
  settingsSlug: any;
  settingsSubTab: any;
  settingsSuccess: any;
  showSlugConfirmModal: any;
  showToast: (message: string, type?: 'success' | 'error' | 'info', actionLabel?: string, onAction?: () => void) => void;
  slugCheckMessage: any;
  slugCheckStatus: any;
  storeQuota: any;
  storeSlug: any;
}

export const DesktopMerchantSettingsView: React.FC<DesktopMerchantSettingsViewProps> = ({
  authFetch,
  fetchMyQuota,
  handleCoverUpload,
  handleLogoUpload,
  handleSettingsSave,
  handleThemeSelect,
  isUserNavRef,
  coverUploading,
  logoUploading,
  pendingStoreCover,
  pendingStoreLogo,
  setPendingStoreCover,
  setPendingStoreLogo,
  setSettingsFieldErrors,
  setSettingsForm,
  setSettingsSlug,
  setSettingsSubTab,
  setShowSlugConfirmModal,
  setShowSubscriptionModal,
  settings,
  settingsFieldErrors,
  settingsForm,
  settingsLoading,
  settingsSlug,
  settingsSubTab,
  settingsSuccess,
  showSlugConfirmModal,
  showToast,
  slugCheckMessage,
  slugCheckStatus,
  storeQuota,
  storeSlug
}) => {
  const [studioFocusRequest, setStudioFocusRequest] = React.useState<ThemeStudioFocusRequest | null>(null);

  const openAboutLayoutStudio = React.useCallback(() => {
    isUserNavRef.current = true;
    setStudioFocusRequest({
      tab: 'layout',
      previewPage: 'about',
      section: 'about_layout',
      nonce: Date.now(),
    });
    setSettingsSubTab('theme');
  }, [isUserNavRef, setSettingsSubTab]);

  return (
    (
                <>
                  {/* Desktop Settings Header */}
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    marginTop: '0.5rem',
                    marginBottom: '1.25rem',
                    flexWrap: 'wrap',
                    gap: '1rem',
                    borderBottom: '1px solid var(--border-light)',
                    paddingBottom: '1.25rem'
                  }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.35rem' }}>
                        <div style={{
                          width: '38px',
                          height: '38px',
                          borderRadius: '10px',
                          backgroundColor: 'var(--primary-glow)',
                          border: '1px solid var(--primary)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: 'var(--primary)'
                        }}>
                          <SlidersHorizontal size={20} strokeWidth={2.2} />
                        </div>
                        <h2 style={{ fontSize: '1.35rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                          Pengaturan Profil &amp; Tampilan Katalog
                        </h2>
                      </div>
                      <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
                        Kelola identitas publik, branding visual, kontak resmi, dan preferensi etalase katalog Anda.
                      </p>
                    </div>
                  </div>

                  {/* Desktop Settings Segmented Sub-Tab Bar (Full-Width Responsive Grid) */}
                  {(() => {
                    const isDomainLocked = !storeQuota?.plan?.has_custom_domain;
                    const settingsTabs: Array<{ id: 'general' | 'contact' | 'about' | 'theme' | 'domain'; label: string; icon: any; isPro?: boolean; isLocked?: boolean }> = [
                      { id: 'general', label: 'Profil & Identitas Utama', icon: Store },
                      { id: 'contact', label: 'Kontak & Saluran Resmi', icon: MessageCircle },
                      { id: 'about', label: 'Halaman Tentang Kami', icon: Sparkles },
                      { id: 'theme', label: 'Tema & Tampilan Visual', icon: Palette },
                      { id: 'domain' as const, label: 'Custom Domain', icon: Globe, isPro: true, isLocked: isDomainLocked }
                    ];

                    return (
                      <div
                        className="desktop-settings-tabs-grid"
                        style={{ '--tab-count': settingsTabs.length } as React.CSSProperties}
                      >
                        {settingsTabs.map(tab => {
                          const Icon = tab.icon;
                          const isActive = settingsSubTab === tab.id;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => {
                                isUserNavRef.current = true;
                                setSettingsSubTab(tab.id as any);
                              }}
                              className={`desktop-settings-tab-btn ${isActive ? 'active' : ''}`}
                            >
                              <Icon size={16} strokeWidth={2.2} style={{ flexShrink: 0 }} />
                              <span className="tab-label">{tab.label}</span>
                              {tab.isPro && (
                                <span style={{
                                  fontSize: '0.58rem',
                                  fontWeight: 900,
                                  padding: '1px 5px',
                                  borderRadius: '4px',
                                  backgroundColor: isActive ? 'rgba(255,255,255,0.22)' : 'rgba(245, 158, 11, 0.14)',
                                  color: isActive ? 'var(--on-primary, #ffffff)' : 'var(--status-warning-text, #b45309)',
                                  border: isActive ? 'none' : '1px solid rgba(245, 158, 11, 0.35)',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '2px',
                                  flexShrink: 0,
                                  letterSpacing: '0.03em'
                                }}>
                                  {tab.isLocked && <Lock size={10} />}
                                  BISNIS
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {/* 1. TEMA & TAMPILAN SUB-TAB (Modular Theme Studio 4-Sumbu ala Canva) */}
                  {settingsSubTab === 'theme' && (
                    <div style={{ width: '100%', marginTop: '1.15rem' }} className="animate-fade-in">
                      <SharedThemeStudioPanel
                        formFactor="desktop"
                        storeTitle={settingsForm?.store_title || settings?.store_title}
                        storeSlogan={settingsForm?.store_slogan || settings?.store_slogan}
                        storeLogoUrl={visibleImageUrlValue(settingsForm?.store_logo_url || settings?.store_logo_url)}
                        storeCoverUrl={visibleImageUrlValue(settingsForm?.store_cover_url || settings?.store_cover_url)}
                        storeCoverPosition={settingsForm?.store_cover_position || settings?.store_cover_position || 'center'}
                        storeSlug={settingsSlug || storeSlug || ''}
                        aboutTitle={settingsForm?.about_title || settings?.about_title}
                        aboutSlogan={settingsForm?.about_slogan || settings?.about_slogan}
                        aboutDescription={settingsForm?.about_description || settings?.about_description}
                        aboutCards={settingsForm?.about_cards ?? settings?.about_cards}
                        aboutLocation={settingsForm?.about_location || settings?.about_location}
                        hasWhatsApp={Boolean((settingsForm?.whatsapp_number || settings?.whatsapp_number || '').trim())}
                        focusRequest={studioFocusRequest}
                        onConsumeFocusRequest={() => setStudioFocusRequest(null)}
                        currentTheme={settingsForm?.store_theme || settings?.store_theme || 'navy'}
                        currentThemeConfig={settingsForm?.theme_config ?? settings?.theme_config}
                        onSaveThemeConfig={(nextConfig, summaryLabel) =>
                          handleThemeSelect(nextConfig.palette, summaryLabel, nextConfig)
                        }
                      />
                    </div>
                  )}

                  {/* FORM SUB-TABS (General, Contact, About) - 2-Column Desktop Layout with Live Preview */}
                  {(settingsSubTab === 'general' || settingsSubTab === 'contact' || settingsSubTab === 'about') && (
                    <div className="desktop-settings-split animate-fade-in" style={{ marginTop: '1.15rem' }}>
                    <form
                      noValidate
                      onSubmit={handleSettingsSave}
                      className="glass-panel"
                      style={{
                        width: '100%',
                        padding: '1.5rem 1.75rem',
                        borderRadius: '1rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card)',
                        boxSizing: 'border-box'
                      }}
                    >
                      {settingsSuccess && (
                        <div className="alert-message alert-success">
                          {settingsSuccess}
                        </div>
                      )}

                      {/* SUB-TAB 1: PROFIL & IDENTITAS UTAMA */}
                      {settingsSubTab === 'general' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                          <VerifiedBadgeStatusCard
                            planCode={storeQuota?.plan?.code || settings?.plan}
                            planName={storeQuota?.plan?.name}
                            hasVerifiedBadge={storeQuota?.plan?.has_verified_badge}
                            onOpenPlans={() => setShowSubscriptionModal(true)}
                          />

                          <div className="form-group" data-field-key="settings_store_title">
                            <label className="form-label">Nama / Judul Katalog *</label>
                            <input 
                              type="text" 
                              aria-label="Nama atau Judul Katalog"
                              className="form-input" 
                              placeholder="Contoh: Catavor Digital"
                              value={settingsForm.store_title || ''}
                              onChange={(e) => {
                                const nextTitle = e.target.value;
                                setSettingsForm((prev: any) => ({ ...prev, store_title: nextTitle }));
                                if (settingsFieldErrors.settings_store_title) {
                                  setSettingsFieldErrors(prev => ({ ...prev, settings_store_title: undefined }));
                                }
                              }}
                              style={catalogInvalidInputStyle(settingsFieldErrors.settings_store_title)}
                            />
                            <CatalogFieldError message={settingsFieldErrors.settings_store_title} />
                          </div>

                          <div className="form-group" data-field-key="settings_store_slug">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem', flexWrap: 'wrap', gap: '0.4rem' }}>
                              <label className="form-label" style={{ margin: 0 }}>ID / Tautan Katalog *</label>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.74rem' }}>
                                {slugCheckStatus === 'checking' && (
                                  <span style={{ color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                    <Loader size={12} className="animate-spin" /> Memeriksa...
                                  </span>
                                )}
                                {slugCheckStatus === 'available' && (
                                  <span style={{ color: '#34d399', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                    <Check size={13} /> {slugCheckMessage}
                                  </span>
                                )}
                                {slugCheckStatus === 'current' && (
                                  <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Tautan Saat Ini</span>
                                )}
                                {(slugCheckStatus === 'taken' || slugCheckStatus === 'invalid') && (
                                  <span style={{ color: '#f87171', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                    <AlertTriangle size={13} /> {slugCheckMessage}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'stretch' }}>
                              <span style={{
                                padding: '0.55rem 0.85rem',
                                background: 'rgba(255,255,255,0.05)',
                                border: '1px solid var(--border-light)',
                                borderRight: 'none',
                                borderRadius: '0.5rem 0 0 0.5rem',
                                fontSize: '0.82rem',
                                color: 'var(--text-secondary)',
                                display: 'flex',
                                alignItems: 'center',
                                userSelect: 'none',
                                fontFamily: 'monospace'
                              }}>
                                catavor.com/
                              </span>
                              <input 
                                type="text" 
                                aria-label="ID atau Tautan Slug Katalog"
                                className="form-input" 
                                placeholder="nama-katalog-anda"
                                value={settingsSlug}
                                onChange={(e) => {
                                  const val = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '');
                                  setSettingsSlug(val);
                                  if (settingsFieldErrors.settings_store_slug) {
                                    setSettingsFieldErrors(prev => ({ ...prev, settings_store_slug: undefined }));
                                  }
                                }}
                                style={{
                                  borderRadius: '0 0.5rem 0.5rem 0',
                                  fontFamily: 'monospace',
                                  fontSize: '0.85rem',
                                  borderColor: settingsFieldErrors.settings_store_slug ? '#f87171' : slugCheckStatus === 'available' ? '#34d399' : (slugCheckStatus === 'taken' || slugCheckStatus === 'invalid') ? '#f87171' : undefined,
                                  ...catalogInvalidInputStyle(settingsFieldErrors.settings_store_slug)
                                }}
                              />
                            </div>
                            <CatalogFieldError message={settingsFieldErrors.settings_store_slug} />
                            <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)', margin: '0.35rem 0 0 0', lineHeight: 1.4 }}>
                              Alamat unik katalog Anda untuk dibagikan ke calon pembeli. Hanya boleh huruf kecil, angka, dan tanda hubung (-).
                            </p>
                          </div>

                          <div className="form-group">
                            <label className="form-label">Logo Resmi (Unggah Gambar atau Tempel URL)</label>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                              {/* Live Preview */}
                              {settingsForm.store_logo_url && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.75rem', backgroundColor: 'rgba(255,255,255,0.02)', border: '1px dashed var(--border-light)', borderRadius: '6px' }}>
                                  <img 
                                    src={settingsForm.store_logo_url} 
                                    alt="Logo Preview" 
                                    style={{ height: '40px', width: 'auto', objectFit: 'contain' }} 
                                  />
                                  <button 
                                    type="button" 
                                    className="btn-danger btn-small"
                                    onClick={() => {
                                      revokePendingBlobUrl(pendingStoreLogo?.previewUrl);
                                      setPendingStoreLogo(null);
                                      setSettingsForm({ ...settingsForm, store_logo_url: '' });
                                    }}
                                    style={{ padding: '0.3rem 0.75rem', fontSize: '0.75rem' }}
                                  >
                                    Hapus Logo
                                  </button>
                                </div>
                              )}
                              
                              <div style={{ display: 'flex', gap: '0.75rem' }}>
                                <input 
                                  type="file" 
                                  accept="image/*" 
                                  onChange={handleLogoUpload}
                                  disabled={logoUploading}
                                  style={{ display: 'none' }}
                                  id="store-logo-file-input-desktop"
                                />
                                <label 
                                  htmlFor="store-logo-file-input-desktop" 
                                  className="btn-secondary"
                                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', cursor: 'pointer', padding: '0.6rem 1.25rem', fontSize: '0.85rem' }}
                                >
                                  {logoUploading ? 'Memproses...' : 'Pilih File Logo dari Perangkat'}
                                </label>
                              </div>

                              <input 
                                type="text" 
                                aria-label="Tautan URL gambar logo resmi"
                                className="form-input" 
                                placeholder="Atau tempel URL gambar logo langsung..."
                                value={visibleImageUrlValue(settingsForm.store_logo_url)}
                                onChange={(e) => {
                                  revokePendingBlobUrl(pendingStoreLogo?.previewUrl);
                                  setPendingStoreLogo(null);
                                  setSettingsForm({ ...settingsForm, store_logo_url: e.target.value });
                                }}
                              />
                            </div>
                          </div>

                          <div className="form-group">
                            <SharedStoreCoverField
                              formFactor="desktop"
                              coverUrl={settingsForm.store_cover_url || ''}
                              coverPosition={settingsForm.store_cover_position || 'center'}
                              logoUrl={settingsForm.store_logo_url || ''}
                              storeTitle={settingsForm.store_title || settings?.store_title}
                              uploading={coverUploading}
                              inputId="store-cover-file-input-desktop"
                              onFileSelect={handleCoverUpload}
                              onUrlChange={(val) => {
                                revokePendingBlobUrl(pendingStoreCover?.previewUrl);
                                setPendingStoreCover(null);
                                setSettingsForm({ ...settingsForm, store_cover_url: val });
                              }}
                              onPositionChange={(pos) => setSettingsForm({ ...settingsForm, store_cover_position: pos })}
                              onRemove={() => {
                                revokePendingBlobUrl(pendingStoreCover?.previewUrl);
                                setPendingStoreCover(null);
                                setSettingsForm({ ...settingsForm, store_cover_url: '' });
                              }}
                            />
                          </div>

                          <div className="form-group" data-field-key="settings_store_slogan">
                            <label className="form-label">Slogan / Tagline Utama *</label>
                            <input 
                              type="text" 
                              aria-label="Slogan atau Tagline Utama"
                              className="form-input" 
                              placeholder="Slogan atau tagline bisnis Anda..."
                              value={settingsForm.store_slogan}
                              onChange={(e) => {
                                setSettingsForm({ ...settingsForm, store_slogan: e.target.value });
                                if (settingsFieldErrors.settings_store_slogan) {
                                  setSettingsFieldErrors(prev => ({ ...prev, settings_store_slogan: undefined }));
                                }
                              }}
                              style={catalogInvalidInputStyle(settingsFieldErrors.settings_store_slogan)}
                            />
                            <CatalogFieldError message={settingsFieldErrors.settings_store_slogan} />
                          </div>

                          <div className="form-group" data-field-key="settings_timezone">
                            <label htmlFor="desktop-settings-store-timezone" className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <Globe size={15} style={{ color: 'var(--primary)' }} />
                              <span>Zona Waktu Pelaporan &amp; Analitik Toko</span>
                            </label>
                            <SharedTimezonePicker
                              inputId="desktop-settings-store-timezone"
                              value={settingsForm.timezone || DEFAULT_TIMEZONE}
                              onChange={(val) => setSettingsForm({ ...settingsForm, timezone: val })}
                            />
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.25rem', lineHeight: 1.45 }}>
                              Menentukan batas ganti hari (00:00), grafik puncak kunjungan 24 jam, tanggal ekspor CSV/ZIP, dan notifikasi langganan toko Anda.
                            </span>
                          </div>

                        </div>
                      )}

                      {/* SUB-TAB 2: KONTAK & SALURAN RESMI */}
                      {settingsSubTab === 'contact' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                          <div className="form-group">
                            <WhatsAppContactsManager 
                              value={settingsForm.whatsapp_number} 
                              onChange={(newVal) => setSettingsForm({ ...settingsForm, whatsapp_number: newVal })} 
                            />
                          </div>

                          <div className="form-group" data-field-key="settings_official_website" style={{ borderTop: '1px dashed var(--border-light)', paddingTop: '1.25rem' }}>
                            <label className="form-label" style={{ fontWeight: 800 }}>
                              Website Resmi / Portal Official
                            </label>
                            <input 
                              type="text"
                              inputMode="url"
                              autoCapitalize="none"
                              autoCorrect="off"
                              spellCheck={false}
                              className="form-input" 
                              placeholder="Contoh: https://website-resmi.com"
                              value={settingsForm.official_website || ''}
                              onChange={(e) => {
                                const nextVal = e.target.value;
                                setSettingsForm({ ...settingsForm, official_website: nextVal });
                                if (settingsFieldErrors.settings_official_website) {
                                  const err = validateOfficialWebsiteField(nextVal);
                                  setSettingsFieldErrors(prev => ({ ...prev, settings_official_website: err || undefined }));
                                }
                              }}
                              onBlur={(e) => {
                                const err = validateOfficialWebsiteField(e.target.value);
                                setSettingsFieldErrors(prev => ({ ...prev, settings_official_website: err || undefined }));
                              }}
                              style={catalogInvalidInputStyle(settingsFieldErrors.settings_official_website)}
                            />
                            <CatalogFieldError message={settingsFieldErrors.settings_official_website} />
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.25rem' }}>
                              * Kosongkan jika tidak ada. Jika diisi, tombol Website Resmi akan otomatis tampil di bagian Hubungi Kami.
                            </span>
                          </div>

                          <div className="form-group" style={{ borderTop: '1px dashed var(--border-light)', paddingTop: '1.25rem' }}>
                            <RichTextarea 
                              label="Lokasi / Alamat Resmi"
                              rows={4}
                              placeholder="Tuliskan alamat lengkap lokasi usaha/katalog, gedung, patokan, tautan Google Maps, atau instruksi rute (Mendukung format teks tebal, poin, dan mode layar penuh)..."
                              value={settingsForm.about_location || ''}
                              onChange={(val) => setSettingsForm({ ...settingsForm, about_location: val })}
                            />
                          </div>

                          <div className="form-group" style={{ borderTop: '1px dashed var(--border-light)', paddingTop: '1.25rem' }}>
                            <OperationalHoursBuilder 
                              value={settingsForm.about_hours || ''}
                              onChange={(val) => setSettingsForm({ ...settingsForm, about_hours: val })}
                              showHours={settingsForm.show_hours ?? false}
                              onToggleShowHours={(show) => setSettingsForm({ ...settingsForm, show_hours: show })}
                            />
                          </div>

                          {/* Dynamic Social Links Builder */}
                          <div style={{ borderTop: '1px dashed var(--border-light)', paddingTop: '1.25rem' }}>
                            {(() => {
                              const currentLinks = (() => {
                                try {
                                  return settingsForm.social_links ? JSON.parse(settingsForm.social_links) : [];
                                } catch {
                                  return [];
                                }
                              })();

                              return (
                                <>
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                                    <div>
                                      <label className="form-label" style={{ margin: 0, fontSize: '0.9rem', fontWeight: 800 }}>Tautan Media Sosial Resmi</label>
                                      <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.15rem' }}>
                                        Hubungkan akun Instagram, TikTok, Facebook, YouTube, atau saluran resmi lainnya
                                      </span>
                                    </div>
                                    {currentLinks.length > 0 && (
                                      <button
                                        type="button"
                                        className="btn-primary"
                                        onClick={() => {
                                          const newLinks = [...currentLinks, { platform: 'Instagram', url: '' }];
                                          setSettingsForm({ ...settingsForm, social_links: JSON.stringify(newLinks) });
                                        }}
                                        style={{
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: '0.35rem',
                                          padding: '0.45rem 0.9rem',
                                          fontSize: '0.78rem',
                                          fontWeight: 800,
                                          borderRadius: '0.4rem',
                                          cursor: 'pointer',
                                          boxShadow: '0 2px 8px rgba(16, 185, 129, 0.25)'
                                        }}
                                      >
                                        <Plus size={14} /> Tambah Sosmed
                                      </button>
                                    )}
                                  </div>

                                  {currentLinks.length === 0 ? (
                                    <div style={{
                                      padding: '1.25rem 1.5rem',
                                      borderRadius: '0.75rem',
                                      backgroundColor: 'var(--primary-glow)',
                                      border: '2px dashed var(--primary)',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      gap: '1.25rem',
                                      marginBottom: '1.25rem',
                                      boxShadow: '0 4px 16px rgba(16, 185, 129, 0.08)'
                                    }}>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                        <div style={{ width: '44px', height: '44px', borderRadius: '50%', backgroundColor: 'var(--primary)', color: 'var(--on-primary, #ffffff)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 4px 12px var(--primary-glow)' }}>
                                          <Share2 size={22} />
                                        </div>
                                        <div>
                                          <h4 style={{ fontSize: '0.92rem', fontWeight: 800, margin: '0 0 0.2rem 0', color: 'var(--text-primary)' }}>
                                            Belum Ada Tautan Media Sosial Resmi
                                          </h4>
                                          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>
                                            Klik tombol di samping untuk menambah akun Instagram, TikTok, Facebook, YouTube, atau saluran resmi katalog Anda.
                                          </p>
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        className="btn-primary"
                                        onClick={() => {
                                          const newLinks = [...currentLinks, { platform: 'Instagram', url: '' }];
                                          setSettingsForm({ ...settingsForm, social_links: JSON.stringify(newLinks) });
                                        }}
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '0.4rem',
                                          padding: '0.6rem 1.1rem',
                                          fontSize: '0.82rem',
                                          fontWeight: 800,
                                          whiteSpace: 'nowrap',
                                          flexShrink: 0,
                                          boxShadow: '0 4px 12px rgba(16, 185, 129, 0.3)'
                                        }}
                                      >
                                        <Plus size={16} /> Tambah Sosmed Sekarang
                                      </button>
                                    </div>
                                  ) : (
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                                      {currentLinks.map((link: any, index: number) => (
                                        <div key={index} style={{ padding: '1rem', border: '1px solid var(--border-light)', borderRadius: '0.5rem', position: 'relative', backgroundColor: 'rgba(255,255,255,0.01)' }}>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const newLinks = currentLinks.filter((_: any, idx: number) => idx !== index);
                                              setSettingsForm({ ...settingsForm, social_links: JSON.stringify(newLinks) });
                                            }}
                                            style={{
                                              position: 'absolute',
                                              top: '0.75rem',
                                              right: '0.75rem',
                                              background: 'none',
                                              border: 'none',
                                              color: '#ef4444',
                                              cursor: 'pointer'
                                            }}
                                            title="Hapus Tautan"
                                          >
                                            <Trash2 size={14} />
                                          </button>

                                          <div className="form-group" style={{ marginBottom: '0.75rem', width: '85%' }}>
                                            <label className="form-label" style={{ fontSize: '0.75rem' }}>Platform *</label>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                              <div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: 'var(--primary-glow)', border: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', flexShrink: 0 }}>
                                                {renderSocialIcon(link.platform || 'Instagram', 18)}
                                              </div>
                                              <DesktopCustomSelect
                                                value={link.platform || 'Instagram'}
                                                onChange={(val) => {
                                                  const newLinks = [...currentLinks];
                                                  newLinks[index].platform = val;
                                                  setSettingsForm({ ...settingsForm, social_links: JSON.stringify(newLinks) });
                                                }}
                                                options={SOCIAL_MEDIA_OPTIONS.map((opt) => ({
                                                  value: opt.key,
                                                  label: opt.label
                                                }))}
                                                ariaLabel="Pilih Platform Sosial Media"
                                                style={{ flex: 1 }}
                                                triggerStyle={{ fontSize: '0.8rem', padding: '0.4rem 0.65rem', minHeight: '36px' }}
                                              />
                                            </div>
                                          </div>

                                          <div className="form-group" style={{ marginBottom: 0 }} data-field-key={`settings_social_url_${index}`}>
                                            <label className="form-label" style={{ fontSize: '0.75rem' }}>URL / Tautan Profil *</label>
                                            <input
                                              type="text"
                                              inputMode="url"
                                              autoCapitalize="none"
                                              autoCorrect="off"
                                              spellCheck={false}
                                              className="form-input"
                                              placeholder="Contoh: https://instagram.com/akun"
                                              value={link.url}
                                              onChange={(e) => {
                                                const nextUrl = e.target.value;
                                                const newLinks = [...currentLinks];
                                                newLinks[index].url = nextUrl;
                                                setSettingsForm({ ...settingsForm, social_links: JSON.stringify(newLinks) });
                                                const errKey = `settings_social_url_${index}`;
                                                if (settingsFieldErrors[errKey]) {
                                                  const err = validateSocialUrlField(nextUrl);
                                                  setSettingsFieldErrors(prev => ({ ...prev, [errKey]: err || undefined }));
                                                }
                                              }}
                                              onBlur={(e) => {
                                                const errKey = `settings_social_url_${index}`;
                                                const err = validateSocialUrlField(e.target.value);
                                                setSettingsFieldErrors(prev => ({ ...prev, [errKey]: err || undefined }));
                                              }}
                                              style={{ fontSize: '0.8rem', padding: '0.4rem 0.6rem', ...catalogInvalidInputStyle(settingsFieldErrors[`settings_social_url_${index}`]) }}
                                            />
                                            <CatalogFieldError message={settingsFieldErrors[`settings_social_url_${index}`]} />
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        </div>
                      )}

                      {/* SUB-TAB 3: HALAMAN TENTANG KAMI */}
                      {settingsSubTab === 'about' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                          {/* Non-redundant status card pointing to Studio Tema (Single Source of Truth) */}
                          <SharedAboutLayoutSummaryCard
                            formFactor="desktop"
                            showInlinePreview={false}
                            themeConfig={settingsForm?.theme_config ?? settings?.theme_config}
                            fallbackTheme={settingsForm?.store_theme || settings?.store_theme || 'navy'}
                            storeTitle={settingsForm?.store_title || settings?.store_title}
                            storeSlogan={settingsForm?.store_slogan || settings?.store_slogan}
                            storeLogoUrl={visibleImageUrlValue(settingsForm?.store_logo_url || settings?.store_logo_url)}
                            storeCoverUrl={visibleImageUrlValue(settingsForm?.store_cover_url || settings?.store_cover_url)}
                            storeCoverPosition={settingsForm?.store_cover_position || settings?.store_cover_position || 'center'}
                            aboutTitle={settingsForm?.about_title}
                            aboutSlogan={settingsForm?.about_slogan}
                            aboutDescription={settingsForm?.about_description}
                            aboutCards={settingsForm?.about_cards}
                            aboutLocation={settingsForm?.about_location}
                            hasWhatsApp={Boolean((settingsForm?.whatsapp_number || '').trim())}
                            onOpenThemeStudioAboutLayout={openAboutLayoutStudio}
                          />

                          <div className="form-group">
                            <label className="form-label">Judul Halaman Tentang Kami</label>
                            <input 
                              type="text" 
                              className="form-input" 
                              placeholder="Contoh: Tentang Catavor"
                              value={settingsForm.about_title || ''}
                              onChange={(e) => setSettingsForm({ ...settingsForm, about_title: e.target.value })}
                            />
                          </div>

                          <div className="form-group">
                            <label className="form-label">Slogan Halaman Tentang Kami</label>
                            <input 
                              type="text" 
                              className="form-input" 
                              placeholder="Contoh: Platform Katalog Digital & Biolink Bisnis Modern"
                              value={settingsForm.about_slogan || ''}
                              onChange={(e) => setSettingsForm({ ...settingsForm, about_slogan: e.target.value })}
                            />
                          </div>

                          <div className="form-group">
                            <RichTextarea 
                              label="Deskripsi Profil Lengkap"
                              rows={5}
                              placeholder="Tuliskan detail profil lengkap bisnis Anda, visi misi, sejarah, atau informasi penting katalog (Mendukung format teks tebal, miring, daftar poin, dan mode layar penuh)..."
                              value={settingsForm.about_description || ''}
                              onChange={(val) => setSettingsForm({ ...settingsForm, about_description: val })}
                            />
                          </div>



                          {/* Dynamic About Cards Builder */}
                          <div style={{ marginTop: '1rem', borderTop: '1px dashed var(--border-light)', paddingTop: '1.25rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                              <label className="form-label" style={{ margin: 0, fontSize: '0.9rem' }}>Kartu Komitmen / Nilai Unggulan</label>
                              <button
                                type="button"
                                onClick={() => {
                                  const currentCards = (() => {
                                    try {
                                      return settingsForm.about_cards ? JSON.parse(settingsForm.about_cards) : [];
                                    } catch {
                                      return [];
                                    }
                                  })();
                                  const newCards = [...currentCards, { title: '', content: '', icon: 'shield' }];
                                  setSettingsForm({ ...settingsForm, about_cards: JSON.stringify(newCards) });
                                }}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  padding: '0.35rem 0.75rem',
                                  fontSize: '0.75rem',
                                  fontWeight: 700,
                                  backgroundColor: 'var(--primary-glow)',
                                  color: 'var(--primary)',
                                  border: '1px solid var(--border-light)',
                                  borderRadius: '0.25rem',
                                  cursor: 'pointer'
                                }}
                              >
                                <Plus size={12} /> Tambah Kartu
                              </button>
                            </div>

                            {(() => {
                              const currentCards = (() => {
                                try {
                                  return settingsForm.about_cards ? JSON.parse(settingsForm.about_cards) : [];
                                } catch {
                                  return [];
                                }
                              })();

                              if (currentCards.length === 0) {
                                return (
                                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '0.5rem 0 1rem 0', fontStyle: 'italic' }}>
                                    Belum ada kartu nilai/komitmen. Klik Tambah Kartu.
                                  </p>
                                );
                              }

                              return (
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                                  {currentCards.map((card: any, index: number) => (
                                    <div key={index} style={{ padding: '1rem', border: '1px solid var(--border-light)', borderRadius: '0.5rem', position: 'relative', backgroundColor: 'rgba(255,255,255,0.01)' }}>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const newCards = currentCards.filter((_: any, idx: number) => idx !== index);
                                          setSettingsForm({ ...settingsForm, about_cards: JSON.stringify(newCards) });
                                        }}
                                        style={{
                                          position: 'absolute',
                                          top: '0.75rem',
                                          right: '0.75rem',
                                          background: 'none',
                                          border: 'none',
                                          color: '#ef4444',
                                          cursor: 'pointer'
                                        }}
                                        title="Hapus Kartu"
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                      
                                      <div className="form-group" style={{ marginBottom: '0.75rem', width: '90%' }}>
                                        <label className="form-label" style={{ fontSize: '0.75rem' }}>Pilih Ikon Kartu *</label>
                                        <DesktopCustomSelect
                                          value={card.icon || 'shield'}
                                          onChange={(val) => {
                                            const newCards = [...currentCards];
                                            newCards[index].icon = val;
                                            setSettingsForm({ ...settingsForm, about_cards: JSON.stringify(newCards) });
                                          }}
                                          options={ABOUT_ICONS_OPTIONS.map((opt) => ({
                                            value: opt.key,
                                            label: opt.label
                                          }))}
                                          ariaLabel="Pilih Ikon Kartu"
                                          triggerStyle={{ fontSize: '0.8rem', padding: '0.4rem 0.65rem', minHeight: '36px' }}
                                        />
                                      </div>

                                      <div className="form-group" style={{ marginBottom: '0.75rem' }} data-field-key={`settings_about_card_title_${index}`}>
                                        <label className="form-label" style={{ fontSize: '0.75rem' }}>Judul Komitmen *</label>
                                        <input
                                          type="text"
                                          className="form-input"
                                          placeholder="Contoh: Garansi Keamanan"
                                          value={card.title}
                                          onChange={(e) => {
                                            const newCards = [...currentCards];
                                            newCards[index].title = e.target.value;
                                            setSettingsForm({ ...settingsForm, about_cards: JSON.stringify(newCards) });
                                            const errKey = `settings_about_card_title_${index}`;
                                            if (settingsFieldErrors[errKey]) {
                                              setSettingsFieldErrors(prev => ({ ...prev, [errKey]: undefined }));
                                            }
                                          }}
                                          style={{ fontSize: '0.8rem', padding: '0.4rem 0.6rem', ...catalogInvalidInputStyle(settingsFieldErrors[`settings_about_card_title_${index}`]) }}
                                        />
                                        <CatalogFieldError message={settingsFieldErrors[`settings_about_card_title_${index}`]} />
                                      </div>

                                      <div className="form-group" style={{ marginBottom: 0 }} data-field-key={`settings_about_card_content_${index}`}>
                                        <label className="form-label" style={{ fontSize: '0.75rem' }}>Deskripsi Kartu *</label>
                                        <textarea
                                          rows={4}
                                          className="form-input"
                                          placeholder="Penjelasan singkat komitmen..."
                                          value={card.content}
                                          onChange={(e) => {
                                            const newCards = [...currentCards];
                                            newCards[index].content = e.target.value;
                                            setSettingsForm({ ...settingsForm, about_cards: JSON.stringify(newCards) });
                                            const errKey = `settings_about_card_content_${index}`;
                                            if (settingsFieldErrors[errKey]) {
                                              setSettingsFieldErrors(prev => ({ ...prev, [errKey]: undefined }));
                                            }
                                          }}
                                          style={{ fontSize: '0.8rem', padding: '0.5rem 0.65rem', minHeight: '90px', resize: 'vertical', ...catalogInvalidInputStyle(settingsFieldErrors[`settings_about_card_content_${index}`]) }}
                                        />
                                        <CatalogFieldError message={settingsFieldErrors[`settings_about_card_content_${index}`]} />
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              );
                            })()}
                          </div>
                        </div>
                      )}

                      <div style={{ marginTop: '1.75rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border-light)' }}>
                        <button 
                          type="submit" 
                          className="btn-primary" 
                          disabled={settingsLoading || settings.dormancy_status === 'suspended' || settings.is_suspended}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            padding: '0.75rem 1.65rem',
                            fontSize: '0.86rem',
                            fontWeight: 800,
                            borderRadius: '0.6rem',
                            boxShadow: '0 4px 14px var(--primary-glow)',
                            ...((settings.dormancy_status === 'suspended' || settings.is_suspended) ? { opacity: 0.6, cursor: 'not-allowed' } : {})
                          }}
                          title={(settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'Katalog sedang dibekukan sementara' : ''}
                        >
                          <Save size={16} strokeWidth={2.2} />
                          <span>
                            {(settings.dormancy_status === 'suspended' || settings.is_suspended)
                              ? 'Terkunci: Katalog Dibekukan'
                              : (settingsLoading ? 'Menyimpan...' : 'Simpan Pengaturan')}
                          </span>
                        </button>
                      </div>
                    </form>
                    <DesktopSettingsLivePreview
                      settings={settings}
                      settingsForm={settingsForm}
                      settingsSlug={settingsSlug}
                      storeSlug={storeSlug}
                      settingsSubTab={settingsSubTab}
                    />
                    </div>
                  )}

                  {/* Modal Konfirmasi Penggantian Tautan / Slug Katalog */}
                  {showSlugConfirmModal && (
                    <div
                      onClick={() => setShowSlugConfirmModal(false)}
                      style={{
                        position: 'fixed',
                        inset: 0,
                        zIndex: 9999,
                        backgroundColor: 'rgba(0, 0, 0, 0.78)',
                        backdropFilter: 'blur(8px)',
                        WebkitBackdropFilter: 'blur(8px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '1.25rem'
                      }}
                    >
                      <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="desktop-slug-confirm-title"
                        onClick={(e) => e.stopPropagation()}
                        className="glass-panel animate-scale-up"
                        style={{
                          maxWidth: '520px',
                          width: '100%',
                          padding: '1.75rem',
                          borderRadius: '1.1rem',
                          border: '1px solid rgba(239, 68, 68, 0.35)',
                          backgroundColor: 'var(--bg-card)',
                          color: 'var(--text-primary)',
                          boxShadow: 'var(--shadow-lg, 0 25px 60px rgba(0, 0, 0, 0.45))'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '1.15rem' }}>
                          <div style={{
                            width: '44px',
                            height: '44px',
                            borderRadius: '11px',
                            backgroundColor: 'rgba(239, 68, 68, 0.12)',
                            border: '1px solid rgba(239, 68, 68, 0.35)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--status-danger-text, #b91c1c)',
                            flexShrink: 0
                          }}>
                            <AlertTriangle size={24} />
                          </div>
                          <div>
                            <h3 id="desktop-slug-confirm-title" style={{ margin: 0, fontSize: '1.18rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                              Konfirmasi Penggantian Tautan Katalog
                            </h3>
                            <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                              Perubahan tautan katalog publik berdampak langsung ke pelanggan
                            </p>
                          </div>
                        </div>

                        <div style={{
                          backgroundColor: 'rgba(239, 68, 68, 0.08)',
                          border: '1px solid rgba(239, 68, 68, 0.28)',
                          borderRadius: '0.75rem',
                          padding: '1rem',
                          marginBottom: '1.25rem',
                          fontSize: '0.82rem',
                          lineHeight: 1.6,
                          color: 'var(--text-primary)'
                        }}>
                          <p style={{ margin: '0 0 0.5rem 0', fontWeight: 700, color: 'var(--status-danger-text, #b91c1c)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                            <span>Peringatan Tautan Lama &amp; Kode QR:</span>
                          </p>
                          <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
                            <li>Tautan lama <strong>catavor.com/{storeSlug || 'katalog-lama'}</strong> akan langsung dinonaktifkan.</li>
                            <li>Kode QR atau brosur cetak yang memakai link lama tidak dapat membuka katalog lagi.</li>
                            <li>Tautan yang sudah dibagikan di bio media sosial atau chat WhatsApp akan menjadi tidak aktif.</li>
                          </ul>
                        </div>

                        <div style={{
                          marginBottom: '1.5rem',
                          padding: '0.85rem 1rem',
                          backgroundColor: 'var(--bg-deep)',
                          borderRadius: '0.65rem',
                          border: '1px solid var(--border-light)'
                        }}>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                            Tautan Baru Katalog Anda:
                          </div>
                          <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--status-info-text, var(--primary))', fontFamily: 'monospace', wordBreak: 'break-all' }}>
                            https://catavor.com/{settingsSlug.trim().toLowerCase()}
                          </div>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                          <button
                            type="button"
                            onClick={() => setShowSlugConfirmModal(false)}
                            style={{
                              minHeight: '42px',
                              padding: '0.6rem 1.25rem',
                              fontSize: '0.84rem',
                              fontWeight: 700,
                              borderRadius: '0.55rem',
                              backgroundColor: 'var(--btn-secondary-bg, var(--bg-deep))',
                              border: '1px solid var(--btn-secondary-border, var(--border-light))',
                              color: 'var(--btn-secondary-text, var(--text-primary))',
                              cursor: 'pointer'
                            }}
                          >
                            Batalkan
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowSlugConfirmModal(false);
                              handleSettingsSave(undefined, true);
                            }}
                            disabled={settingsLoading}
                            style={{
                              minHeight: '42px',
                              padding: '0.6rem 1.25rem',
                              fontSize: '0.84rem',
                              fontWeight: 800,
                              borderRadius: '0.55rem',
                              backgroundColor: '#dc2626',
                              border: 'none',
                              color: '#ffffff',
                              cursor: settingsLoading ? 'not-allowed' : 'pointer',
                              opacity: settingsLoading ? 0.65 : 1
                            }}
                          >
                            {settingsLoading ? 'Memproses...' : 'Ya, Saya Paham & Ubah Tautan'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Custom Domain Settings Section (2-Column Desktop Layout with Best-Practice Companion Panel) */}
                  {settingsSubTab === 'domain' && (
                    <div className="desktop-settings-split animate-fade-in" style={{ marginTop: '1.15rem' }}>
                      <div
                        className="glass-panel"
                        style={{
                          width: '100%',
                          padding: '1.5rem 1.75rem',
                          borderRadius: '1rem',
                          border: '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-card)',
                          boxSizing: 'border-box',
                          minWidth: 0
                        }}
                      >
                        <CustomDomainSettingsPanel
                          variant="desktop"
                          storeSlug={storeSlug || ''}
                          quota={storeQuota}
                          apiBase={API_BASE}
                          authFetch={authFetch}
                          showToast={showToast}
                          onRefreshQuota={fetchMyQuota}
                          onOpenUpgrade={() => setShowSubscriptionModal('pro_business')}
                        />
                      </div>
                      <DesktopCustomDomainGuidePanel
                        storeSlug={storeSlug || ''}
                        quota={storeQuota}
                      />
                    </div>
                  )}

                  {/* End of Settings Content */}
                </>
              )
  );
};
