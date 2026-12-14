import React from 'react';
import { REKBER_FACTORY_DEFAULTS } from '../../utils/tabletPlatformConsoleHelpers';
import { COOKIE_SESSION_MARKER, hasClientSessionMarker } from '../../../../shared/auth/cookieSession';
import { AccessDeniedPanel } from '../../../../shared/rbac/AccessDeniedPanel';
import { revokePendingBlobUrl, visibleImageUrlValue } from '../../../../shared/upload/deferredImageUpload';
import { normalizeQuickWANumber, applyPhoneInputWithCaret, formatPhoneInputText } from '../../../../shared/whatsapp/quickStoreWhatsApp';
import { ErrorBoundary } from '../../components/ErrorBoundary';
import { SafeImage } from '../../components/SafeImage';
import { TabletCustomSelect } from '../../components/TabletCustomSelect';
import { smartBack } from '../../utils/navigation';
import { Briefcase, Building2, Check, CheckCheck, ChevronLeft, ChevronRight, Copy, DollarSign, ExternalLink, FileCode, Filter, Globe, HelpCircle, Image as ImageIcon, Layers, Link as LinkIcon, Loader2, Lock, MessageSquare, Package, PawPrint, PhoneCall, Plus, RefreshCw, Scale, Search, ShieldCheck, ShoppingBag, Sliders, Sprout, Store as StoreIcon, Tag, Trash2, Upload, Utensils, X, Zap } from 'lucide-react';

const AdminCompanyProfileConsole = React.lazy(() => import('../../../../shared/company/AdminCompanyProfileConsole').then(m => ({ default: m.AdminCompanyProfileConsole })));
const AdminFaqMasterConsole = React.lazy(() => import('../../../../shared/faq/AdminFaqMasterConsole').then(m => ({ default: m.AdminFaqMasterConsole })));
const AdminSafeDomainsManagement = React.lazy(() => import('../../components/AdminSafeDomainsManagement').then(m => ({ default: m.AdminSafeDomainsManagement })));
const PlatformBrandingConsole = React.lazy(() => import('../../../../shared/branding/PlatformBrandingConsole').then(m => ({ default: m.PlatformBrandingConsole })));
const TabletPolicyManager = React.lazy(() => import('../../components/TabletPolicyManager').then(m => ({ default: m.TabletPolicyManager })));

export interface TabletPlatformMasterDataViewProps {
  canAccessMasterData: any;
  canManageSupportTemplates: any;
  canManageSystemSettings: any;
  cannedTemplates: any;
  copiedTemplateId: any;
  currentUser: any;
  googleSettings: any;
  handleCopyTemplate: any;
  handleDeleteTemplate: any;
  handleOpenCreateTemplate: any;
  handleOpenEditTemplate: any;
  handleResetDefaultTemplates: any;
  handleResetRekberDefaults: any;
  handleSaveRekberSettings: any;
  handleSwitchMasterSubTab: any;
  handleToggleTemplateActive: any;
  handleUploadRekberLogo: any;
  isDark: any;
  isSavingSettings: any;
  isUploadingRekberLogo: any;
  loadingTemplates: any;
  masterSubTab: any;
  pendingRekberLogo: any;
  rekberActiveTemplateTab: any;
  rekberLogoInputRef: any;
  setGoogleSettings: any;
  setPendingRekberLogo: any;
  setRekberActiveTemplateTab: any;
  setTemplateCategoryFilter: any;
  setTemplatePage: any;
  setTemplateSearchQuery: any;
  showToast: any;
  templateCategoryFilter: any;
  templateCategoryOptions: any;
  templateLimit: any;
  templatePage: any;
  templatePagination: any;
  templateSearchQuery: any;
  theme: any;
  themeMode: any;
  token: any;
}

export const TabletPlatformMasterDataView: React.FC<TabletPlatformMasterDataViewProps> = ({
  canAccessMasterData,
  canManageSupportTemplates,
  canManageSystemSettings,
  cannedTemplates,
  copiedTemplateId,
  currentUser,
  googleSettings,
  handleCopyTemplate,
  handleDeleteTemplate,
  handleOpenCreateTemplate,
  handleOpenEditTemplate,
  handleResetDefaultTemplates,
  handleResetRekberDefaults,
  handleSaveRekberSettings,
  handleSwitchMasterSubTab,
  handleToggleTemplateActive,
  handleUploadRekberLogo,
  isDark,
  isSavingSettings,
  isUploadingRekberLogo,
  loadingTemplates,
  masterSubTab,
  pendingRekberLogo,
  rekberActiveTemplateTab,
  rekberLogoInputRef,
  setGoogleSettings,
  setPendingRekberLogo,
  setRekberActiveTemplateTab,
  setTemplateCategoryFilter,
  setTemplatePage,
  setTemplateSearchQuery,
  showToast,
  templateCategoryFilter,
  templateCategoryOptions,
  templateLimit,
  templatePage,
  templatePagination,
  templateSearchQuery,
  theme,
  themeMode,
  token,
}) => {
  return (
    (
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, height: '100%', overflow: 'hidden', backgroundColor: 'var(--bg-main)' }}>
              {/* Segmented Sub-Tab Switcher Bar */}
              <div style={{
                padding: '0.85rem 1.5rem',
                borderBottom: '1px solid var(--border-light)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                backgroundColor: 'var(--bg-deep)',
                flexWrap: 'wrap',
                flexShrink: 0
              }}>
                {canManageSystemSettings && (
                  <button
                    type="button"
                    onClick={() => handleSwitchMasterSubTab('company')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.55rem 1.05rem',
                      borderRadius: '0.75rem',
                      border: `1.5px solid ${masterSubTab === 'company' ? (isDark ? '#60a5fa' : '#1d4ed8') : 'var(--border-light)'}`,
                      backgroundColor: masterSubTab === 'company' ? 'rgba(37, 99, 235, 0.15)' : 'var(--bg-card)',
                      color: masterSubTab === 'company' ? (isDark ? '#93c5fd' : '#1d4ed8') : 'var(--text-muted)',
                      fontSize: '0.82rem',
                      fontWeight: masterSubTab === 'company' ? 800 : 600,
                      cursor: 'pointer',
                      minHeight: '44px',
                      transition: 'all 0.18s ease'
                    }}
                  >
                    <Building2 size={17} />
                    <span>Profil Perusahaan &amp; Kontak</span>
                  </button>
                )}

                {(canManageSystemSettings || canAccessMasterData) && (
                  <button
                    type="button"
                    onClick={() => handleSwitchMasterSubTab('branding')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.55rem 1.05rem',
                      borderRadius: '0.75rem',
                      border: `1.5px solid ${masterSubTab === 'branding' ? (isDark ? '#38bdf8' : '#0369a1') : 'var(--border-light)'}`,
                      backgroundColor: masterSubTab === 'branding' ? 'rgba(2, 132, 199, 0.15)' : 'var(--bg-card)',
                      color: masterSubTab === 'branding' ? (isDark ? '#38bdf8' : '#0369a1') : 'var(--text-muted)',
                      fontSize: '0.82rem',
                      fontWeight: masterSubTab === 'branding' ? 800 : 600,
                      cursor: 'pointer',
                      minHeight: '44px',
                      transition: 'all 0.18s ease'
                    }}
                  >
                    <ImageIcon size={17} />
                    <span>Branding &amp; Logo</span>
                  </button>
                )}

                {canManageSystemSettings && (
                  <button
                    type="button"
                    onClick={() => handleSwitchMasterSubTab('faq')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.55rem 1.05rem',
                      borderRadius: '0.75rem',
                      border: `1.5px solid ${masterSubTab === 'faq' ? (isDark ? '#fbbf24' : '#92400e') : 'var(--border-light)'}`,
                      backgroundColor: masterSubTab === 'faq' ? 'rgba(217, 119, 6, 0.15)' : 'var(--bg-card)',
                      color: masterSubTab === 'faq' ? (isDark ? '#fbbf24' : '#92400e') : 'var(--text-muted)',
                      fontSize: '0.82rem',
                      fontWeight: masterSubTab === 'faq' ? 800 : 600,
                      cursor: 'pointer',
                      minHeight: '44px',
                      transition: 'all 0.18s ease'
                    }}
                  >
                    <HelpCircle size={17} />
                    <span>Master FAQ</span>
                  </button>
                )}

                {canManageSystemSettings && (
                  <button
                    type="button"
                    onClick={() => handleSwitchMasterSubTab('rekber')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.55rem 1.15rem',
                      borderRadius: '0.75rem',
                      border: `1.5px solid ${masterSubTab === 'rekber' ? (isDark ? '#34d399' : '#047857') : 'var(--border-light)'}`,
                      backgroundColor: masterSubTab === 'rekber' ? 'rgba(16, 185, 129, 0.15)' : 'var(--bg-card)',
                      color: masterSubTab === 'rekber' ? (isDark ? '#34d399' : '#047857') : 'var(--text-muted)',
                      fontSize: '0.82rem',
                      fontWeight: masterSubTab === 'rekber' ? 800 : 600,
                      cursor: 'pointer',
                      minHeight: '44px',
                      transition: 'all 0.18s ease'
                    }}
                  >
                    <ShieldCheck size={17} />
                    <span>Proteksi Rekber Syariah</span>
                    <span style={{
                      fontSize: '0.65rem',
                      padding: '0.1rem 0.45rem',
                      borderRadius: '999px',
                      fontWeight: 700,
                      backgroundColor: googleSettings.rekber_enabled !== '0'
                        ? (isDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255, 255, 255, 0.85)')
                        : (isDark ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255, 255, 255, 0.85)'),
                      color: googleSettings.rekber_enabled !== '0' ? (isDark ? '#34d399' : '#065f46') : (isDark ? '#fca5a5' : '#b91c1c')
                    }}>
                      {googleSettings.rekber_enabled !== '0' ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </button>
                )}

                {canManageSystemSettings && (
                  <button
                    type="button"
                    onClick={() => handleSwitchMasterSubTab('domains')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.55rem 1.15rem',
                      borderRadius: '0.75rem',
                      border: `1.5px solid ${masterSubTab === 'domains' ? 'var(--primary)' : 'var(--border-light)'}`,
                      backgroundColor: masterSubTab === 'domains' ? 'rgba(59, 130, 246, 0.15)' : 'var(--bg-card)',
                      color: masterSubTab === 'domains' ? 'var(--primary)' : 'var(--text-muted)',
                      fontSize: '0.82rem',
                      fontWeight: masterSubTab === 'domains' ? 800 : 600,
                      cursor: 'pointer',
                      minHeight: '44px',
                      transition: 'all 0.18s ease'
                    }}
                  >
                    <Globe size={17} />
                    <span>Whitelist Domain Aman</span>
                  </button>
                )}

                {canManageSupportTemplates && (
                  <button
                    type="button"
                    onClick={() => handleSwitchMasterSubTab('templates')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.55rem 1.15rem',
                      borderRadius: '0.75rem',
                      border: `1.5px solid ${masterSubTab === 'templates' ? (isDark ? '#c4b5fd' : '#6d28d9') : 'var(--border-light)'}`,
                      backgroundColor: masterSubTab === 'templates' ? 'rgba(139, 92, 246, 0.15)' : 'var(--bg-card)',
                      color: masterSubTab === 'templates' ? (isDark ? '#c4b5fd' : '#6d28d9') : 'var(--text-muted)',
                      fontSize: '0.82rem',
                      fontWeight: masterSubTab === 'templates' ? 800 : 600,
                      cursor: 'pointer',
                      minHeight: '44px',
                      transition: 'all 0.18s ease'
                    }}
                  >
                    <Zap size={17} />
                    <span>Template Balasan CS</span>
                    <span style={{
                      fontSize: '0.65rem',
                      padding: '0.1rem 0.45rem',
                      borderRadius: '999px',
                      fontWeight: 700,
                      backgroundColor: 'rgba(139, 92, 246, 0.2)',
                      color: isDark ? '#c4b5fd' : '#6d28d9'
                    }}>
                      {templatePagination.total || cannedTemplates.length}
                    </span>
                  </button>
                )}

                {canManageSystemSettings && (
                  <button
                    type="button"
                    onClick={() => handleSwitchMasterSubTab('policies')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.55rem 1.15rem',
                      borderRadius: '0.75rem',
                      border: `1.5px solid ${masterSubTab === 'policies' ? (isDark ? '#34d399' : '#047857') : 'var(--border-light)'}`,
                      backgroundColor: masterSubTab === 'policies' ? 'rgba(16, 185, 129, 0.15)' : 'var(--bg-card)',
                      color: masterSubTab === 'policies' ? (isDark ? '#34d399' : '#047857') : 'var(--text-muted)',
                      fontSize: '0.82rem',
                      fontWeight: masterSubTab === 'policies' ? 800 : 600,
                      cursor: 'pointer',
                      minHeight: '44px',
                      transition: 'all 0.18s ease'
                    }}
                  >
                    <Scale size={17} />
                    <span>Kebijakan &amp; Legalitas</span>
                    <span style={{
                      fontSize: '0.65rem',
                      padding: '0.1rem 0.45rem',
                      borderRadius: '999px',
                      fontWeight: 700,
                      backgroundColor: 'rgba(16, 185, 129, 0.2)',
                      color: isDark ? '#34d399' : '#047857'
                    }}>
                      7 Dokumen
                    </span>
                  </button>
                )}
              </div>

              {/* Subtab Content Area */}
              <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', paddingBottom: '3rem' }}>
                {!canManageSystemSettings && masterSubTab !== 'templates' && masterSubTab !== 'branding' && (
                  <AccessDeniedPanel
                    moduleName="Konfigurasi Master Sistem"
                    roleSlug={currentUser?.platform_role}
                    isDark={isDark}
                    onBack={canManageSupportTemplates ? () => handleSwitchMasterSubTab('templates') : undefined}
                    backLabel="Buka Template Balasan CS"
                  />
                )}
                {/* SUBTAB 1: REKBER SYARIAH ESCROW */}
                {canManageSystemSettings && masterSubTab === 'rekber' && (
                  <div style={{ padding: '1.5rem', boxSizing: 'border-box' }}>
                    <div style={{ maxWidth: '960px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                      {/* Security Advisory Callout */}
                      <div style={{
                        padding: '1rem 1.25rem',
                        borderRadius: '1rem',
                        backgroundColor: isDark ? 'rgba(16, 185, 129, 0.08)' : 'rgba(16, 185, 129, 0.06)',
                        border: '1px solid rgba(16, 185, 129, 0.25)',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.75rem'
                      }}>
                        <div style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '0.65rem',
                          backgroundColor: 'rgba(16, 185, 129, 0.15)',
                          color: isDark ? '#34d399' : '#047857',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}>
                          <Lock size={18} />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          <strong style={{ fontSize: '0.88rem', color: isDark ? '#34d399' : '#047857' }}>
                            Otoritas Terpusat Platform
                          </strong>
                          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                            Platform Catavor bermitra resmi eksklusif dengan <strong>rekbersyariah.com</strong>. Layanan Rekber Syariah aktif untuk 6 tipe katalog: <strong>Barang Fisik, Menu Kuliner, Item Digital, Jasa & Layanan, Tanaman, dan Hewan</strong> (Properti otomatis dikecualikan via Notaris/PPAT).
                          </p>
                        </div>
                      </div>

                      {/* Main Configuration Form */}
                      <form onSubmit={handleSaveRekberSettings} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                        {/* 1. MASTER TOGGLE & CREDENTIALS CARD */}
                        <div style={{
                          padding: '1.25rem',
                          borderRadius: '1rem',
                          backgroundColor: 'var(--bg-card)',
                          border: '1px solid var(--border-light)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '1.25rem'
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.85rem', borderBottom: '1px solid var(--border-light)' }}>
                            <div>
                              <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                Status Master Layanan Rekber
                              </h4>
                              <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                                Kontrol global izin transaksi Rekber Syariah di seluruh katalog platform
                              </p>
                            </div>

                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', cursor: 'pointer' }}>
                              <span style={{
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                padding: '0.2rem 0.65rem',
                                borderRadius: '999px',
                                backgroundColor: googleSettings.rekber_enabled !== '0'
                                  ? (isDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(16, 185, 129, 0.12)')
                                  : (isDark ? 'rgba(239, 68, 68, 0.2)' : 'rgba(239, 68, 68, 0.12)'),
                                color: googleSettings.rekber_enabled !== '0' ? (isDark ? '#34d399' : '#047857') : (isDark ? '#fca5a5' : '#b91c1c'),
                                border: `1px solid ${googleSettings.rekber_enabled !== '0' ? 'rgba(16, 185, 129, 0.35)' : 'rgba(239, 68, 68, 0.35)'}`
                              }}>
                                {googleSettings.rekber_enabled !== '0' ? 'Aktif' : 'Nonaktif'}
                              </span>
                              <input
                                type="checkbox"
                                checked={googleSettings.rekber_enabled !== '0'}
                                onChange={(e: any) => setGoogleSettings((prev: any) => ({
                                  ...prev,
                                  rekber_enabled: e.target.checked ? '1' : '0'
                                }))}
                                style={{ width: '20px', height: '20px', cursor: 'pointer', accentColor: '#10b981' }}
                              />
                            </label>
                          </div>

                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.25rem' }}>
                            {/* Left Column: Text Inputs */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                              {/* Partner Name */}
                              <div>
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.35rem' }}>
                                  Nama Layanan Mitra
                                </label>
                                <input
                                  type="text"
                                  value={googleSettings.rekber_partner_name || 'Rekber Syariah'}
                                  onChange={(e: any) => setGoogleSettings((prev: any) => ({ ...prev, rekber_partner_name: e.target.value }))}
                                  placeholder="Contoh: Rekber Syariah"
                                  style={{
                                    width: '100%',
                                    minHeight: '44px',
                                    padding: '0.65rem 0.85rem',
                                    borderRadius: '0.65rem',
                                    border: '1px solid var(--border-light)',
                                    backgroundColor: 'var(--bg-deep)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.82rem',
                                    outline: 'none',
                                    boxSizing: 'border-box'
                                  }}
                                />
                              </div>

                              {/* Official Website URL */}
                              {(() => {
                                const effectiveRekberUrl = (googleSettings.rekber_website_url || '').trim() || 'https://rekbersyariah.com';
                                const safeTestRekberHref = /^https?:\/\//i.test(effectiveRekberUrl) ? effectiveRekberUrl : `https://${effectiveRekberUrl}`;
                                return (
                              <div>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                    Alamat Website Resmi Mitra
                                  </label>
                                  <a
                                    href={safeTestRekberHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.25rem',
                                      minHeight: '44px',
                                      padding: '0 0.45rem',
                                      fontSize: '0.74rem',
                                      color: isDark ? '#34d399' : '#047857',
                                      fontWeight: 700,
                                      textDecoration: 'none'
                                    }}
                                  >
                                    <span>Tes Buka</span>
                                    <ExternalLink size={12} />
                                  </a>
                                </div>
                                <input
                                  type="text"
                                  inputMode="url"
                                  autoCapitalize="none"
                                  autoCorrect="off"
                                  spellCheck={false}
                                  value={googleSettings.rekber_website_url !== undefined ? googleSettings.rekber_website_url : 'https://rekbersyariah.com'}
                                  onChange={(e: any) => setGoogleSettings((prev: any) => ({ ...prev, rekber_website_url: e.target.value }))}
                                  placeholder="https://rekbersyariah.com"
                                  style={{
                                    width: '100%',
                                    minHeight: '44px',
                                    padding: '0.65rem 0.85rem',
                                    borderRadius: '0.65rem',
                                    border: '1px solid var(--border-light)',
                                    backgroundColor: 'var(--bg-deep)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.82rem',
                                    outline: 'none',
                                    boxSizing: 'border-box'
                                  }}
                                />
                              </div>
                                );
                              })()}

                              {/* WhatsApp Number */}
                              <div>
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.35rem' }}>
                                  Nomor WhatsApp Resmi Admin Rekber
                                </label>
                                <input
                                  type="tel"
                                  inputMode="tel"
                                  value={formatPhoneInputText(googleSettings.rekber_wa_number || '')}
                                  onChange={(e: any) => {
                                    applyPhoneInputWithCaret(e.currentTarget, e.target.value, (formatted) =>
                                      setGoogleSettings((prev: any) => ({
                                        ...prev,
                                        rekber_wa_number: formatted.replace(/[^0-9]/g, '')
                                      }))
                                    );
                                  }}
                                  placeholder="Contoh: 62 811 2202 27 (Default resmi)"
                                  style={{
                                    width: '100%',
                                    minHeight: '44px',
                                    padding: '0.65rem 0.85rem',
                                    borderRadius: '0.65rem',
                                    border: '1px solid var(--border-light)',
                                    backgroundColor: 'var(--bg-deep)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.82rem',
                                    fontVariantNumeric: 'tabular-nums',
                                    letterSpacing: '0.02em',
                                    outline: 'none',
                                    boxSizing: 'border-box'
                                  }}
                                />
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.3rem', display: 'block' }}>
                                  Format internasional diawali 62 (contoh: 62 811 2202 27). Spasi tampil otomatis untuk memudahkan verifikasi.
                                </span>
                              </div>
                            </div>

                            {/* Right Column: Logo Upload */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                              <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                <ImageIcon size={16} style={{ color: '#10b981' }} />
                                <span>Logo / Ikon Resmi Partner Rekber</span>
                              </label>

                              <div style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.85rem',
                                padding: '1rem',
                                borderRadius: '0.85rem',
                                backgroundColor: 'var(--bg-deep)',
                                border: '1px dashed var(--border-light)'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                  {/* Live Preview Box */}
                                  <div style={{
                                    width: '64px',
                                    height: '64px',
                                    borderRadius: '0.65rem',
                                    overflow: 'hidden',
                                    flexShrink: 0
                                  }}>
                                    <SafeImage
                                      src={googleSettings.rekber_logo_url}
                                      alt="Logo Partner"
                                      emptyLabel="Logo Belum Diunggah"
                                      emptySubLabel="Pilih berkas PNG/SVG"
                                      errorLabel="Logo Rusak"
                                      errorSubLabel="Tidak terbaca"
                                      compact={true}
                                      objectFit="contain"
                                      title={googleSettings.rekber_logo_url ? "Logo Partner Rekber" : "Logo mitra belum diunggah"}
                                    />
                                  </div>

                                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                    <input
                                      type="file"
                                      ref={rekberLogoInputRef}
                                      accept="image/*"
                                      style={{ display: 'none' }}
                                      onChange={(e) => {
                                        if (e.target.files && e.target.files[0]) {
                                          handleUploadRekberLogo(e.target.files[0]);
                                          e.target.value = '';
                                        }
                                      }}
                                    />
                                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                                      <button
                                        type="button"
                                        onClick={() => rekberLogoInputRef.current?.click()}
                                        disabled={isUploadingRekberLogo}
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '0.4rem',
                                          minHeight: '44px',
                                          padding: '0.5rem 0.9rem',
                                          fontSize: '0.78rem',
                                          fontWeight: 700,
                                          borderRadius: '0.55rem',
                                          border: '1px solid var(--border-light)',
                                          backgroundColor: 'var(--bg-card)',
                                          color: 'var(--text-primary)',
                                          cursor: isUploadingRekberLogo ? 'not-allowed' : 'pointer'
                                        }}
                                      >
                                        {isUploadingRekberLogo ? (
                                          <>
                                            <Loader2 size={13} className="animate-spin" />
                                            <span>Mengunggah...</span>
                                          </>
                                        ) : (
                                          <>
                                            <Upload size={13} />
                                            <span>Pilih Gambar</span>
                                          </>
                                        )}
                                      </button>

                                      {googleSettings.rekber_logo_url && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            revokePendingBlobUrl(pendingRekberLogo?.previewUrl);
                                            setPendingRekberLogo(null);
                                            setGoogleSettings((prev: any) => ({ ...prev, rekber_logo_url: '' }));
                                          }}
                                          style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '0.35rem',
                                            minHeight: '44px',
                                            padding: '0.5rem 0.85rem',
                                            fontSize: '0.78rem',
                                            fontWeight: 700,
                                            borderRadius: '0.55rem',
                                            border: '1px solid rgba(239, 68, 68, 0.3)',
                                            backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                            color: isDark ? '#fca5a5' : '#b91c1c',
                                            cursor: 'pointer'
                                          }}
                                        >
                                          <Trash2 size={13} />
                                          <span>Hapus</span>
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <input
                                  type="text"
                                  value={visibleImageUrlValue(googleSettings.rekber_logo_url)}
                                  onChange={(e) => {
                                    revokePendingBlobUrl(pendingRekberLogo?.previewUrl);
                                    setPendingRekberLogo(null);
                                    setGoogleSettings((prev: any) => ({ ...prev, rekber_logo_url: e.target.value }));
                                  }}
                                  placeholder="Atau tempel URL gambar (https://...)"
                                  style={{
                                    width: '100%',
                                    minHeight: '44px',
                                    padding: '0.55rem 0.75rem',
                                    borderRadius: '0.55rem',
                                    border: '1px solid var(--border-light)',
                                    backgroundColor: 'var(--bg-card)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.78rem',
                                    outline: 'none',
                                    boxSizing: 'border-box'
                                  }}
                                />

                                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                  Tampil di Landing Page platform (seksi Transaksi Aman) dan dialog info rekber katalog publik.
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* 2. DYNAMIC MESSAGE TEMPLATES CARD */}
                        <div style={{
                          padding: '1.25rem',
                          borderRadius: '1rem',
                          backgroundColor: 'var(--bg-card)',
                          border: '1px solid var(--border-light)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '1rem'
                        }}>
                          <div>
                            <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                              Format Template Pesan WhatsApp
                            </h4>
                            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                              Template teks pesan otomatis saat pembeli mengklik aksi transaksi Rekber di katalog publik
                            </p>
                          </div>

                          {/* Dynamic Variables Guide Chips */}
                          <div style={{
                            padding: '0.75rem 1rem',
                            borderRadius: '0.75rem',
                            backgroundColor: 'var(--bg-deep)',
                            border: '1px dashed var(--border-light)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.45rem'
                          }}>
                            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-primary)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                              <Tag size={13} style={{ color: '#0284c7' }} />
                              <span>Klik variabel di bawah untuk menyisipkan ke dalam draf template:</span>
                            </span>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                              {[
                                { code: '{item_name}', label: 'Nama Produk', icon: <ShoppingBag size={11} /> },
                                { code: '{item_price}', label: 'Harga', icon: <DollarSign size={11} /> },
                                { code: '{item_type_label}', label: 'Label Kategori', icon: <Layers size={11} /> },
                                { code: '{store_title}', label: 'Nama Toko', icon: <StoreIcon size={11} /> },
                                { code: '{rekber_website_url}', label: 'URL Website', icon: <Globe size={11} /> },
                                { code: '{rekber_website_domain}', label: 'Domain Web', icon: <LinkIcon size={11} /> },
                                { code: '{rekber_wa_number}', label: 'No WA Rekber', icon: <PhoneCall size={11} /> },
                                { code: '{rekber_wa_section}', label: 'Paragraf Bantuan', icon: <ShieldCheck size={11} /> },
                              ].map((item, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => {
                                    const keyName = `rekber_template_${rekberActiveTemplateTab}`;
                                    setGoogleSettings((prev: any) => ({
                                      ...prev,
                                      [keyName]: `${prev[keyName] || ''} ${item.code}`
                                    }));
                                  }}
                                  style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 600,
                                    minHeight: '44px',
                                    padding: '0.25rem 0.65rem',
                                    borderRadius: '0.5rem',
                                    backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(2, 132, 199, 0.08)',
                                    color: isDark ? '#38bdf8' : '#0369a1',
                                    border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(2, 132, 199, 0.2)'}`,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem',
                                    cursor: 'pointer'
                                  }}
                                >
                                  <span>{item.icon}</span>
                                  <code>{item.code}</code>
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* 6 Category Tabs */}
                          <div style={{ display: 'flex', gap: '0.4rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '0.5rem', overflowX: 'auto', scrollbarWidth: 'thin', WebkitOverflowScrolling: 'touch' }}>
                            {[
                              { key: 'physical', label: 'Barang Fisik', icon: <Package size={14} /> },
                              { key: 'food', label: 'Kuliner', icon: <Utensils size={14} /> },
                              { key: 'digital', label: 'Item Digital', icon: <FileCode size={14} /> },
                              { key: 'service', label: 'Jasa/Layanan', icon: <Briefcase size={14} /> },
                              { key: 'plant', label: 'Tanaman', icon: <Sprout size={14} /> },
                              { key: 'fauna', label: 'Hewan', icon: <PawPrint size={14} /> },
                            ].map((tab) => (
                              <button
                                key={tab.key}
                                type="button"
                                onClick={() => setRekberActiveTemplateTab(tab.key as any)}
                                style={{
                                  minHeight: '44px',
                                  padding: '0.45rem 0.85rem',
                                  borderRadius: '0.55rem',
                                  border: `1px solid ${rekberActiveTemplateTab === tab.key ? (isDark ? '#34d399' : '#047857') : 'transparent'}`,
                                  backgroundColor: rekberActiveTemplateTab === tab.key
                                    ? (isDark ? 'rgba(16, 185, 129, 0.18)' : 'rgba(16, 185, 129, 0.12)')
                                    : 'transparent',
                                  color: rekberActiveTemplateTab === tab.key ? (isDark ? '#34d399' : '#047857') : 'var(--text-muted)',
                                  fontSize: '0.78rem',
                                  fontWeight: rekberActiveTemplateTab === tab.key ? 800 : 600,
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap',
                                  flexShrink: 0,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '0.4rem',
                                  minWidth: '44px'
                                }}
                              >
                                <span>{tab.icon}</span>
                                <span>{tab.label}</span>
                              </button>
                            ))}
                          </div>

                          {/* 2-Column Split: Active Textarea & Live Simulation */}
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1rem' }}>
                            {/* Left: Textarea Editor */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                              <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                                Edit Format Teks Template:
                              </label>
                              <textarea
                                rows={7}
                                value={googleSettings[`rekber_template_${rekberActiveTemplateTab}`] || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setGoogleSettings((prev: any) => {
                                    const next = { ...prev, [`rekber_template_${rekberActiveTemplateTab}`]: val };
                                    if (rekberActiveTemplateTab === 'physical') {
                                      next.rekber_template_general = val;
                                    }
                                    return next;
                                  });
                                }}
                                placeholder={REKBER_FACTORY_DEFAULTS[`rekber_template_${rekberActiveTemplateTab}`]}
                                style={{
                                  width: '100%',
                                  padding: '0.75rem',
                                  borderRadius: '0.65rem',
                                  border: '1px solid var(--border-light)',
                                  backgroundColor: 'var(--bg-deep)',
                                  color: 'var(--text-primary)',
                                  fontSize: '0.8rem',
                                  fontFamily: 'monospace',
                                  lineHeight: 1.5,
                                  outline: 'none',
                                  boxSizing: 'border-box',
                                  resize: 'vertical'
                                }}
                              />
                            </div>

                            {/* Right: Real-Time WhatsApp Live Simulation Preview */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                              <label style={{ fontSize: '0.76rem', fontWeight: 700, color: isDark ? '#34d399' : '#047857', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                <MessageSquare size={13} />
                                <span>Pratinjau Balon Pesan WhatsApp (Simulasi Nyata):</span>
                              </label>
                              <div style={{
                                padding: '0.85rem 1rem',
                                borderRadius: '0.75rem',
                                backgroundColor: isDark ? '#064e3b' : '#dcfce7',
                                color: isDark ? '#ecfdf5' : '#14532d',
                                fontSize: '0.78rem',
                                lineHeight: 1.5,
                                whiteSpace: 'pre-wrap',
                                border: `1px solid ${isDark ? 'rgba(16, 185, 129, 0.3)' : 'rgba(16, 185, 129, 0.25)'}`,
                                minHeight: '150px',
                                maxHeight: '240px',
                                overflowY: 'auto'
                              }}>
                                {(() => {
                                  const websiteUrl = googleSettings.rekber_website_url || 'https://rekbersyariah.com';
                                  let websiteDomain = 'rekbersyariah.com';
                                  try {
                                    websiteDomain = new URL(websiteUrl.startsWith('http') ? websiteUrl : `https://${websiteUrl}`).hostname || 'rekbersyariah.com';
                                  } catch { }
                                  const waNumber = (googleSettings.rekber_wa_number || '62811220227').trim();
                                  const cleanWANum = normalizeQuickWANumber(waNumber) || '62811220227';
                                  const waLink = `https://wa.me/${cleanWANum}`;
                                  const waSection = ` atau hubungi WhatsApp Admin Rekber Syariah di *+${cleanWANum}* agar dapat dibuatkan grup transaksi bersama`;

                                  let tmpl = '';
                                  let sampleName = 'Sepatu Sneakers Vintage Original';
                                  let samplePrice = 'Rp 450.000';
                                  let typeLabel = 'Barang Fisik';

                                  if (rekberActiveTemplateTab === 'food') {
                                    tmpl = googleSettings.rekber_template_food || REKBER_FACTORY_DEFAULTS.rekber_template_food;
                                    sampleName = 'Paket Nasi Kebuli Kambing Spesial';
                                    samplePrice = 'Rp 85.000';
                                    typeLabel = 'Menu Kuliner';
                                  } else if (rekberActiveTemplateTab === 'digital') {
                                    tmpl = googleSettings.rekber_template_digital || REKBER_FACTORY_DEFAULTS.rekber_template_digital;
                                    sampleName = 'Preset Lightroom Pro & Lisensi E-Book';
                                    samplePrice = 'Rp 120.000';
                                    typeLabel = 'Item Digital';
                                  } else if (rekberActiveTemplateTab === 'service') {
                                    tmpl = googleSettings.rekber_template_service || REKBER_FACTORY_DEFAULTS.rekber_template_service;
                                    sampleName = 'Jasa Desain Arsitektur & Denah 3D';
                                    samplePrice = 'Rp 1.500.000';
                                    typeLabel = 'Layanan Jasa';
                                  } else if (rekberActiveTemplateTab === 'plant') {
                                    tmpl = googleSettings.rekber_template_plant || REKBER_FACTORY_DEFAULTS.rekber_template_plant;
                                    sampleName = 'Tanaman Hias Monstera Variegata Albo';
                                    samplePrice = 'Rp 650.000';
                                    typeLabel = 'Tanaman';
                                  } else if (rekberActiveTemplateTab === 'fauna') {
                                    tmpl = googleSettings.rekber_template_fauna || REKBER_FACTORY_DEFAULTS.rekber_template_fauna;
                                    sampleName = 'Kucing British Shorthair Pedigree';
                                    samplePrice = 'Rp 4.500.000';
                                    typeLabel = 'Hewan';
                                  } else {
                                    tmpl = googleSettings.rekber_template_physical || googleSettings.rekber_template_general || REKBER_FACTORY_DEFAULTS.rekber_template_physical;
                                  }

                                  return (tmpl || '')
                                    .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
                                    .replace(/{store_title}/g, 'Catavor Demo Store')
                                    .replace(/{item_name}/g, sampleName)
                                    .replace(/{product_name}/g, sampleName)
                                    .replace(/{item_price}/g, samplePrice)
                                    .replace(/{product_price}/g, samplePrice)
                                    .replace(/{item_type_label}/g, typeLabel)
                                    .replace(/{rekber_website_url}/g, websiteUrl)
                                    .replace(/{rekber_website_domain}/g, websiteDomain)
                                    .replace(/{rekber_wa_number}/g, cleanWANum)
                                    .replace(/{rekber_wa_link}/g, waLink)
                                    .replace(/{rekber_wa_section}/g, waSection);
                                })()}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Submit & Reset Actions */}
                        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '0.75rem', marginTop: '0.25rem' }}>
                          <button
                            type="button"
                            onClick={handleResetRekberDefaults}
                            disabled={isSavingSettings}
                            style={{
                              padding: '0.65rem 1.15rem',
                              borderRadius: '0.65rem',
                              border: '1px solid rgba(239, 68, 68, 0.3)',
                              backgroundColor: 'transparent',
                              color: isDark ? '#fca5a5' : '#b91c1c',
                              fontSize: '0.8rem',
                              fontWeight: 700,
                              cursor: isSavingSettings ? 'not-allowed' : 'pointer',
                              minHeight: '44px'
                            }}
                          >
                            Reset Standar Pabrik
                          </button>

                          <button
                            type="submit"
                            disabled={isSavingSettings}
                            style={{
                              padding: '0.65rem 1.5rem',
                              borderRadius: '0.65rem',
                              border: 'none',
                              backgroundColor: '#047857',
                              backgroundImage: 'linear-gradient(135deg, #047857 0%, #065f46 100%)',
                              color: '#ffffff',
                              fontSize: '0.82rem',
                              fontWeight: 800,
                              cursor: isSavingSettings ? 'not-allowed' : 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.5rem',
                              boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)',
                              minHeight: '44px'
                            }}
                          >
                            {isSavingSettings ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                            <span>{isSavingSettings ? 'Menyimpan...' : 'Simpan Konfigurasi Rekber'}</span>
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                )}

                {/* SUBTAB 2: SAFE DOMAINS WHITELIST */}
                {canManageSystemSettings && masterSubTab === 'domains' && (
                  <div style={{ padding: '1rem', boxSizing: 'border-box' }}>
                    <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AdminSafeDomainsManagement
                      token={token}
                      themeMode={themeMode}
                    />
</React.Suspense>
                  </div>
                )}

                {/* SUBTAB 3: CANNED RESPONSES / TEMPLATE CS */}
                {canManageSupportTemplates && masterSubTab === 'templates' && (
                  <div style={{ padding: '1.5rem', boxSizing: 'border-box' }}>
                    <div style={{ maxWidth: '1000px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                      {/* Top Action & Filter Bar */}
                      <div style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.85rem',
                        padding: '1rem',
                        borderRadius: '1rem',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-light)'
                      }}>
                        {/* Search Input, Category Select & Action Buttons */}
                        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                          <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
                            <Search size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                            <input
                              type="text"
                              value={templateSearchQuery}
                              onChange={(e) => setTemplateSearchQuery(e.target.value)}
                              placeholder="Cari judul, shortcut (/salam), atau isi template..."
                              style={{
                                width: '100%',
                                minHeight: '44px',
                                padding: '0.65rem 2.75rem 0.65rem 2.4rem',
                                borderRadius: '0.65rem',
                                backgroundColor: 'var(--bg-deep)',
                                border: '1px solid var(--border-light)',
                                color: 'var(--text-primary)',
                                fontSize: '0.82rem',
                                outline: 'none',
                                boxSizing: 'border-box'
                              }}
                            />
                            {templateSearchQuery && (
                              <button
                                type="button"
                                aria-label="Bersihkan pencarian template"
                                onClick={() => setTemplateSearchQuery('')}
                                style={{
                                  position: 'absolute',
                                  right: '0.15rem',
                                  top: '50%',
                                  transform: 'translateY(-50%)',
                                  background: 'none',
                                  border: 'none',
                                  color: 'var(--text-muted)',
                                  cursor: 'pointer',
                                  minWidth: '44px',
                                  minHeight: '44px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  padding: 0
                                }}
                              >
                                <X size={14} />
                              </button>
                            )}
                          </div>

                          <div style={{ minWidth: '190px', flexShrink: 0 }}>
                            <TabletCustomSelect
                              variant="filter"
                              value={templateCategoryFilter}
                              onChange={(val) => {
                                setTemplateCategoryFilter(val);
                                setTemplatePage(1);
                              }}
                              options={templateCategoryOptions}
                              icon={<Filter size={15} />}
                              placeholder="Pilih Kategori"
                              interceptBack={true}
                            />
                          </div>

                          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexShrink: 0 }}>
                            <button
                              type="button"
                              onClick={handleResetDefaultTemplates}
                              style={{
                                padding: '0.6rem 0.95rem',
                                borderRadius: '0.65rem',
                                border: '1px solid var(--border-light)',
                                backgroundColor: 'transparent',
                                color: 'var(--text-muted)',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                minHeight: '44px',
                                minWidth: '44px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.35rem'
                              }}
                            >
                              <RefreshCw size={13} />
                              <span>Reset Standar</span>
                            </button>

                            <button
                              type="button"
                              onClick={handleOpenCreateTemplate}
                              style={{
                                padding: '0.6rem 1.15rem',
                                borderRadius: '0.65rem',
                                border: 'none',
                                backgroundColor: '#6d28d9',
                                color: '#ffffff',
                                fontSize: '0.82rem',
                                fontWeight: 800,
                                cursor: 'pointer',
                                minHeight: '44px',
                                minWidth: '44px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.4rem',
                                boxShadow: '0 4px 14px rgba(139, 92, 246, 0.3)'
                              }}
                            >
                              <Plus size={16} />
                              <span>Tambah Template</span>
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Template Cards Grid */}
                      {loadingTemplates ? (
                        <div style={{ padding: '3.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                          <Loader2 size={28} className="animate-spin" style={{ margin: '0 auto 0.5rem', display: 'block', color: '#8b5cf6' }} />
                          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Memuat daftar template CS...</span>
                        </div>
                      ) : cannedTemplates.length === 0 ? (
                        <div style={{
                          padding: '3rem 1.5rem',
                          textAlign: 'center',
                          backgroundColor: 'var(--bg-card)',
                          borderRadius: '1rem',
                          border: '1px dashed var(--border-light)',
                          color: 'var(--text-muted)'
                        }}>
                          <Zap size={36} style={{ margin: '0 auto 0.5rem', display: 'block', opacity: 0.3 }} />
                          <strong style={{ fontSize: '0.95rem', display: 'block', marginBottom: '0.35rem', color: 'var(--text-primary)' }}>
                            Tidak Ada Template Ditemukan
                          </strong>
                          <p style={{ fontSize: '0.8rem', margin: '0 0 1rem', color: 'var(--text-muted)' }}>
                            Belum ada template pada kategori atau kata kunci pencarian ini.
                          </p>
                          <button
                            type="button"
                            onClick={handleOpenCreateTemplate}
                            style={{
                              minHeight: '44px',
                              padding: '0.55rem 1.15rem',
                              borderRadius: '0.65rem',
                              backgroundColor: '#6d28d9',
                              border: 'none',
                              color: '#fff',
                              fontSize: '0.8rem',
                              fontWeight: 800,
                              cursor: 'pointer'
                            }}
                          >
                            + Tambah Template Baru
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '1rem' }}>
                          {cannedTemplates.map((tmpl: any) => {
                            const catColors: Record<string, { bg: string; text: string; label: string }> = {
                              general: { bg: 'rgba(56, 189, 248, 0.15)', text: isDark ? '#38bdf8' : '#0369a1', label: 'Umum' },
                              billing: { bg: 'rgba(16, 185, 129, 0.15)', text: isDark ? '#34d399' : '#047857', label: 'Keuangan' },
                              technical: { bg: 'rgba(245, 158, 11, 0.15)', text: isDark ? '#fbbf24' : '#92400e', label: 'Teknis' },
                              closing: { bg: 'rgba(168, 85, 247, 0.15)', text: isDark ? '#d8b4fe' : '#7e22ce', label: 'Penutupan' },
                              account: { bg: 'rgba(244, 63, 94, 0.15)', text: isDark ? '#fda4af' : '#be123c', label: 'Akun' }
                            };
                            const catInfo = catColors[tmpl.category] || { bg: 'rgba(148, 163, 184, 0.15)', text: isDark ? '#cbd5e1' : '#475569', label: tmpl.category || 'Umum' };
                            const isCopied = copiedTemplateId === tmpl.id;

                            return (
                              <div
                                key={tmpl.id}
                                style={{
                                  backgroundColor: 'var(--bg-card)',
                                  border: `1px solid ${tmpl.is_active !== false ? 'var(--border-light)' : 'rgba(148, 163, 184, 0.2)'}`,
                                  borderRadius: '1rem',
                                  padding: '1.15rem',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.75rem',
                                  opacity: tmpl.is_active !== false ? 1 : 0.65,
                                  boxShadow: '0 2px 8px rgba(0,0,0,0.04)'
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', minWidth: 0, flex: 1 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                                      <span style={{
                                        fontSize: '0.66rem',
                                        fontWeight: 800,
                                        padding: '0.12rem 0.5rem',
                                        borderRadius: '999px',
                                        backgroundColor: catInfo.bg,
                                        color: catInfo.text
                                      }}>
                                        {catInfo.label}
                                      </span>

                                      {(tmpl.shortcut || tmpl.shortcut_code) && (
                                        <span style={{
                                          fontSize: '0.66rem',
                                          fontWeight: 800,
                                          padding: '0.12rem 0.45rem',
                                          borderRadius: '0.35rem',
                                          backgroundColor: 'rgba(139, 92, 246, 0.12)',
                                          color: isDark ? '#c4b5fd' : '#6d28d9'
                                        }}>
                                          /{tmpl.shortcut || tmpl.shortcut_code}
                                        </span>
                                      )}

                                      <span style={{
                                        fontSize: '0.62rem',
                                        fontWeight: 700,
                                        padding: '0.1rem 0.4rem',
                                        borderRadius: '0.35rem',
                                        backgroundColor: tmpl.is_active !== false ? 'rgba(16, 185, 129, 0.12)' : 'rgba(148, 163, 184, 0.12)',
                                        color: tmpl.is_active !== false ? (isDark ? '#34d399' : '#047857') : (isDark ? '#cbd5e1' : '#475569')
                                      }}>
                                        {tmpl.is_active !== false ? 'Aktif' : 'Nonaktif'}
                                      </span>
                                    </div>

                                    <strong style={{ fontSize: '0.92rem', color: 'var(--text-primary)', fontWeight: 800, marginTop: '0.15rem' }}>
                                      {tmpl.title}
                                    </strong>
                                  </div>

                                  {/* Action Buttons */}
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                                    <button
                                      type="button"
                                      aria-label={`Salin isi template ${tmpl.title}`}
                                      onClick={() => handleCopyTemplate(tmpl)}
                                      style={{
                                        padding: '0.4rem',
                                        borderRadius: '0.45rem',
                                        backgroundColor: 'var(--bg-deep)',
                                        border: '1px solid var(--border-light)',
                                        color: isCopied ? (isDark ? '#34d399' : '#047857') : 'var(--text-muted)',
                                        cursor: 'pointer',
                                        minWidth: '44px',
                                        minHeight: '44px',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                      }}
                                      title="Salin Isi Template"
                                    >
                                      {isCopied ? <CheckCheck size={14} /> : <Copy size={14} />}
                                    </button>

                                    <button
                                      type="button"
                                      aria-label={tmpl.is_active !== false ? `Nonaktifkan template ${tmpl.title}` : `Aktifkan template ${tmpl.title}`}
                                      onClick={() => handleToggleTemplateActive(tmpl)}
                                      style={{
                                        padding: '0.4rem',
                                        borderRadius: '0.45rem',
                                        backgroundColor: 'var(--bg-deep)',
                                        border: '1px solid var(--border-light)',
                                        color: tmpl.is_active !== false ? (isDark ? '#34d399' : '#047857') : 'var(--text-muted)',
                                        cursor: 'pointer',
                                        minWidth: '44px',
                                        minHeight: '44px',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                      }}
                                      title={tmpl.is_active !== false ? 'Nonaktifkan' : 'Aktifkan'}
                                    >
                                      {tmpl.is_active !== false ? <Check size={14} /> : <X size={14} />}
                                    </button>

                                    <button
                                      type="button"
                                      aria-label={`Edit template ${tmpl.title}`}
                                      onClick={() => handleOpenEditTemplate(tmpl)}
                                      style={{
                                        padding: '0.4rem',
                                        borderRadius: '0.45rem',
                                        backgroundColor: 'var(--bg-deep)',
                                        border: '1px solid var(--border-light)',
                                        color: isDark ? '#60a5fa' : '#1d4ed8',
                                        cursor: 'pointer',
                                        minWidth: '44px',
                                        minHeight: '44px',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                      }}
                                      title="Edit Template"
                                    >
                                      <Sliders size={14} />
                                    </button>

                                    <button
                                      type="button"
                                      aria-label={`Hapus template ${tmpl.title}`}
                                      onClick={() => handleDeleteTemplate(tmpl.id, tmpl.title)}
                                      style={{
                                        padding: '0.4rem',
                                        borderRadius: '0.45rem',
                                        backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                        border: '1px solid rgba(239, 68, 68, 0.25)',
                                        color: isDark ? '#fca5a5' : '#b91c1c',
                                        cursor: 'pointer',
                                        minWidth: '44px',
                                        minHeight: '44px',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                      }}
                                      title="Hapus Template"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </div>
                                </div>

                                {/* Template Message Content Box */}
                                <div style={{
                                  padding: '0.75rem 0.85rem',
                                  borderRadius: '0.65rem',
                                  backgroundColor: 'var(--bg-deep)',
                                  border: '1px solid var(--border-light)',
                                  fontSize: '0.8rem',
                                  color: 'var(--text-secondary)',
                                  lineHeight: 1.5,
                                  whiteSpace: 'pre-wrap',
                                  wordBreak: 'break-word',
                                  maxHeight: '120px',
                                  overflowY: 'auto'
                                }}>
                                  {tmpl.content}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Server-Side Pagination Bar */}
                      {templatePagination.total_pages > 1 && (
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '1rem 1.25rem',
                          borderRadius: '1rem',
                          backgroundColor: 'var(--bg-card)',
                          border: '1px solid var(--border-light)',
                          flexWrap: 'wrap',
                          gap: '0.75rem'
                        }}>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                            {(() => {
                              const totalCount = Number(templatePagination.total ?? cannedTemplates.length);
                              const startIdx = totalCount > 0 ? ((templatePage - 1) * templateLimit) + 1 : 0;
                              const endIdx = Math.min(templatePage * templateLimit, totalCount);
                              return (
                                <span>
                                  Menampilkan <strong style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{startIdx} - {endIdx}</strong> dari <strong style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{totalCount}</strong> template
                                </span>
                              );
                            })()}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <button
                              type="button"
                              disabled={templatePage <= 1 || loadingTemplates}
                              onClick={() => {
                                setTemplatePage((p: any) => Math.max(1, p - 1));
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                padding: '0.45rem 0.95rem',
                                borderRadius: '0.55rem',
                                border: '1px solid var(--border-light)',
                                backgroundColor: 'var(--bg-deep)',
                                color: templatePage <= 1 ? 'var(--text-muted)' : 'var(--text-primary)',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                cursor: templatePage <= 1 ? 'not-allowed' : 'pointer',
                                opacity: templatePage <= 1 ? 0.45 : 1,
                                minHeight: '44px',
                                minWidth: '44px'
                              }}
                            >
                              <ChevronLeft size={15} />
                              <span>Sebelumnya</span>
                            </button>

                            <div style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              minWidth: '60px',
                              padding: '0.45rem 0.75rem',
                              borderRadius: '0.55rem',
                              backgroundColor: 'rgba(139, 92, 246, 0.12)',
                              border: '1px solid rgba(139, 92, 246, 0.25)',
                              color: isDark ? '#c4b5fd' : '#6d28d9',
                              fontSize: '0.8rem',
                              fontWeight: 800,
                              minHeight: '44px'
                            }}>
                              <span>{templatePage}</span>
                              <span style={{ opacity: 0.5, margin: '0 0.25rem' }}>/</span>
                              <span>{templatePagination.total_pages}</span>
                            </div>

                            <button
                              type="button"
                              disabled={templatePage >= templatePagination.total_pages || loadingTemplates}
                              onClick={() => {
                                setTemplatePage((p: any) => Math.min(templatePagination.total_pages, p + 1));
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.35rem',
                                padding: '0.45rem 0.95rem',
                                borderRadius: '0.55rem',
                                border: '1px solid var(--border-light)',
                                backgroundColor: 'var(--bg-deep)',
                                color: templatePage >= templatePagination.total_pages ? 'var(--text-muted)' : 'var(--text-primary)',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                cursor: templatePage >= templatePagination.total_pages ? 'not-allowed' : 'pointer',
                                opacity: templatePage >= templatePagination.total_pages ? 0.45 : 1,
                                minHeight: '44px',
                                minWidth: '44px'
                              }}
                            >
                              <span>Berikutnya</span>
                              <ChevronRight size={15} />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* SUBTAB 4: PROFIL PERUSAHAAN & KONTAK RESMI PLATFORM */}
                {canManageSystemSettings && masterSubTab === 'company' && (
                  <div style={{ padding: '1.5rem', boxSizing: 'border-box' }}>
                    <div style={{ maxWidth: '960px', margin: '0 auto' }}>
                      <ErrorBoundary sectionName="Profil Perusahaan & Kontak Resmi">
                        <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AdminCompanyProfileConsole
                          token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
                          isDark={isDark}
                          onNotify={(msg, type) => showToast(msg, type || 'success')}
                        />
</React.Suspense>
                      </ErrorBoundary>
                    </div>
                  </div>
                )}

                {/* SUBTAB 6: MASTER FAQ PLATFORM */}
                {canManageSystemSettings && masterSubTab === 'faq' && (
                  <div style={{ padding: '1.5rem', boxSizing: 'border-box' }}>
                    <div style={{ maxWidth: '960px', margin: '0 auto' }}>
                      <ErrorBoundary sectionName="Master FAQ Platform">
                        <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AdminFaqMasterConsole
                          token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
                          isDark={isDark}
                          onNotify={(msg, type) => showToast(msg, type || 'success')}
                        />
</React.Suspense>
                      </ErrorBoundary>
                    </div>
                  </div>
                )}

                {/* SUBTAB 7: BRANDING & LOGO PLATFORM */}
                {(canManageSystemSettings || canAccessMasterData) && masterSubTab === 'branding' && (
                  <div style={{ padding: '1.5rem', boxSizing: 'border-box' }}>
                    <div style={{ maxWidth: '960px', margin: '0 auto' }}>
                      <ErrorBoundary sectionName="Branding & Logo Platform">
                        <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<PlatformBrandingConsole
                          token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
                          apiBaseUrl="/api"
                          isDark={isDark}
                          device="tablet"
                          canEdit={canManageSystemSettings}
                          showToast={(_type, msg) => showToast(msg, _type === 'error' ? 'error' : 'success')}
                        />
</React.Suspense>
                      </ErrorBoundary>
                    </div>
                  </div>
                )}

                {/* SUBTAB 5: KEBIJAKAN & LEGALITAS PLATFORM */}
                {canManageSystemSettings && masterSubTab === 'policies' && (
                  <ErrorBoundary sectionName="Manajemen Kebijakan Platform">
                    <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<TabletPolicyManager
                      token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
                      isDark={isDark}
                      theme={theme}
                      showToast={showToast}
                      backLabel="Master Data"
                      onBack={() => {
                        smartBack(() => handleSwitchMasterSubTab('rekber'));
                      }}
                    />
</React.Suspense>
                  </ErrorBoundary>
                )}
              </div>
            </div>
          )
  );
};

export default TabletPlatformMasterDataView;
