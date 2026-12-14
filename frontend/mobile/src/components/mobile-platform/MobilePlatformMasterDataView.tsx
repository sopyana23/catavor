import { Database, Globe, ChevronRight, Zap, ShieldCheck, Building2, Scale, HelpCircle, Image as ImageIcon, Layers, Search, Filter, RefreshCw, Check, X, Sliders, Trash2, ChevronLeft, Lock, ExternalLink, Loader2, Upload, Tag, ShoppingBag, DollarSign, Store, Link as LinkIcon, PhoneCall, Package, Utensils, FileCode, Briefcase, Sprout, PawPrint, ArrowLeft } from 'lucide-react';
import { AccessDeniedPanel } from '../../../../shared/rbac/AccessDeniedPanel';
import React from 'react';
import { MobileCustomSelect } from '../MobileCustomSelect';
import { SafeImage } from '../SafeImage';
import { revokePendingBlobUrl, visibleImageUrlValue } from '../../../../shared/upload/deferredImageUpload';
import { REKBER_FACTORY_DEFAULTS } from './platformPortalHelpers';
import { ErrorBoundary } from '../ErrorBoundary';
import { hasClientSessionMarker, COOKIE_SESSION_MARKER } from '../../../../shared/auth/cookieSession';
import { normalizeQuickWANumber, applyPhoneInputWithCaret, formatPhoneInputText } from '../../../../shared/whatsapp/quickStoreWhatsApp';

const AdminSafeDomainsManagement = React.lazy(() => import('../AdminSafeDomainsManagement').then((m) => ({ default: m.AdminSafeDomainsManagement })));
const AdminCompanyProfileConsole = React.lazy(() => import('../../../../shared/company/AdminCompanyProfileConsole').then((m) => ({ default: m.AdminCompanyProfileConsole })));
const AdminFaqMasterConsole = React.lazy(() => import('../../../../shared/faq/AdminFaqMasterConsole').then((m) => ({ default: m.AdminFaqMasterConsole })));
const PlatformBrandingConsole = React.lazy(() => import('../../../../shared/branding/PlatformBrandingConsole').then((m) => ({ default: m.PlatformBrandingConsole })));
const MobilePolicyManager = React.lazy(() => import('../MobilePolicyManager').then((m) => ({ default: m.MobilePolicyManager })));

export interface MobilePlatformMasterDataViewProps {
  ctx: Record<string, any>;
}

export const MobilePlatformMasterDataView: React.FC<MobilePlatformMasterDataViewProps> = ({ ctx }) => {
  const {
    activeView,
    canAccessMasterData,
    canManageSupportTemplates,
    canManageSystemSettings,
    cannedTemplates,
    fetchCannedTemplates,
    googleSettings,
    handleDeleteTemplate,
    handleOpenCreateTemplate,
    handleOpenEditTemplate,
    handleResetRekberDefaults,
    handleSaveRekberSettings,
    handleToggleTemplateActive,
    handleUploadRekberLogo,
    isDark,
    isUploadingRekberLogo,
    loadingTemplates,
    masterSubView,
    mobileTemplateCategoryOptions,
    pendingRekberLogo,
    rekberActiveTemplateTab,
    rekberLogoInputRef,
    roleSlug,
    savingSettings,
    setGoogleSettings,
    setMasterSubView,
    setPendingRekberLogo,
    setRekberActiveTemplateTab,
    setTemplateCategoryFilter,
    setTemplatePage,
    setTemplateSearchQuery,
    setToastMsg,
    templateCategoryFilter,
    templateLimit,
    templatePage,
    templatePagination,
    templateSearchQuery,
    theme,
    themeMode,
    token,
    updatePlatformUrl,
  } = ctx;

  return (
    <>
{activeView === 'master_data' && canAccessMasterData && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
          {/* 1. MASTER HUB: MENU PILIHAN MASTER PLATFORM */}
          {masterSubView === 'menu' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {/* Header Hero Banner */}
              <div style={{
                padding: '1rem',
                borderRadius: '1rem',
                background: isDark
                  ? 'linear-gradient(135deg, rgba(56, 189, 248, 0.12) 0%, rgba(16, 185, 129, 0.08) 100%)'
                  : 'linear-gradient(135deg, rgba(2, 132, 199, 0.08) 0%, rgba(16, 185, 129, 0.06) 100%)',
                border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.25)' : 'rgba(2, 132, 199, 0.2)'}`,
                display: 'flex',
                alignItems: 'center',
                gap: '0.85rem',
                boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.25)' : '0 2px 10px rgba(0,0,0,0.03)'
              }}>
                <div style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '0.85rem',
                  background: isDark
                    ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)'
                    : 'linear-gradient(135deg, #38bdf8 0%, #0284c7 100%)',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 4px 12px rgba(2, 132, 199, 0.35)',
                  flexShrink: 0
                }}>
                  <Database size={22} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                    <h4 style={{
                      margin: 0,
                      fontSize: '0.92rem',
                      fontWeight: 800,
                      color: theme.textPrimary,
                      letterSpacing: '-0.01em'
                    }}>
                      Data Master
                    </h4>
                    <span style={{
                      fontSize: '0.62rem',
                      padding: '0.1rem 0.45rem',
                      borderRadius: '999px',
                      fontWeight: 700,
                      backgroundColor: isDark ? 'rgba(56, 189, 248, 0.2)' : 'rgba(3, 105, 161, 0.12)',
                      color: isDark ? '#38bdf8' : '#0369a1',
                      border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(3, 105, 161, 0.2)'}`
                    }}>
                      Pilihan Master
                    </span>
                  </div>
                  <p style={{
                    margin: '0.2rem 0 0 0',
                    fontSize: '0.72rem',
                    color: theme.textSecondary,
                    lineHeight: 1.35
                  }}>
                    Pilih entitas data acuan atau konfigurasi master di bawah ini untuk dikelola.
                  </p>
                </div>
              </div>

              {/* Grid / List of Master Cards */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: '0.75rem'
              }}>
                {/* Master Option 1: Master Domain Aman */}
                {canManageSystemSettings && (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setMasterSubView('domains');
                    updatePlatformUrl('master_data', null, 'domains');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setMasterSubView('domains');
                      updatePlatformUrl('master_data', null, 'domains');
                    }
                  }}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    padding: '1rem',
                    borderRadius: '1rem',
                    backgroundColor: theme.card,
                    border: `1.5px solid ${isDark ? 'rgba(16, 185, 129, 0.28)' : 'rgba(16, 185, 129, 0.2)'}`,
                    cursor: 'pointer',
                    transition: 'all 0.18s ease',
                    boxShadow: isDark ? '0 4px 14px rgba(0,0,0,0.2)' : '0 2px 8px rgba(0,0,0,0.03)',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#10b981';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = isDark ? 'rgba(16, 185, 129, 0.28)' : 'rgba(16, 185, 129, 0.2)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '0.85rem',
                        backgroundColor: isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.1)',
                        border: `1px solid ${isDark ? 'rgba(16, 185, 129, 0.35)' : 'rgba(16, 185, 129, 0.25)'}`,
                        color: isDark ? '#34d399' : '#047857',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <Globe size={21} />
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: theme.textPrimary }}>
                            Master Domain Aman
                          </h4>
                        </div>
                        <span style={{ fontSize: '0.7rem', color: isDark ? '#34d399' : '#047857', fontWeight: 700 }}>
                          Whitelist URL & Ekosistem
                        </span>
                      </div>
                    </div>

                    <span style={{
                      fontSize: '0.64rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.5rem',
                      borderRadius: '999px',
                      backgroundColor: isDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(16, 185, 129, 0.1)',
                      color: isDark ? '#34d399' : '#047857',
                      border: '1px solid rgba(16, 185, 129, 0.3)',
                      whiteSpace: 'nowrap'
                    }}>
                      Proteksi Keamanan
                    </span>
                  </div>

                  <p style={{
                    margin: '0 0 0.85rem 0',
                    fontSize: '0.73rem',
                    color: theme.textSecondary,
                    lineHeight: 1.45
                  }}>
                    Kelola daftar whitelist URL domain mitra resmi, verifikasi akses keluar bebas hambatan, dan proteksi phishing ekosistem.
                  </p>

                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.65rem',
                    borderTop: `1px solid ${theme.border}`,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    color: isDark ? '#34d399' : '#047857'
                  }}>
                    <span>Buka Master Domain</span>
                    <div style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '0.5rem',
                      backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <ChevronRight size={15} />
                    </div>
                  </div>
                </div>
                )}

                {/* Master Option 2: Template Pesan Cepat CS */}
                {canManageSupportTemplates && (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setMasterSubView('templates');
                    updatePlatformUrl('master_data', null, 'templates');
                    fetchCannedTemplates(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setMasterSubView('templates');
                      updatePlatformUrl('master_data', null, 'templates');
                      fetchCannedTemplates(true);
                    }
                  }}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    padding: '1rem',
                    borderRadius: '1rem',
                    backgroundColor: theme.card,
                    border: `1.5px solid ${isDark ? 'rgba(56, 189, 248, 0.28)' : 'rgba(2, 132, 199, 0.2)'}`,
                    cursor: 'pointer',
                    transition: 'all 0.18s ease',
                    boxShadow: isDark ? '0 4px 14px rgba(0,0,0,0.2)' : '0 2px 8px rgba(0,0,0,0.03)',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = isDark ? '#38bdf8' : '#0284c7';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = isDark ? 'rgba(56, 189, 248, 0.28)' : 'rgba(2, 132, 199, 0.2)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '0.85rem',
                        backgroundColor: isDark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(2, 132, 199, 0.1)',
                        border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(2, 132, 199, 0.25)'}`,
                        color: isDark ? '#38bdf8' : '#0369a1',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <Zap size={21} />
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: theme.textPrimary }}>
                            Template Pesan Cepat CS
                          </h4>
                        </div>
                        <span style={{ fontSize: '0.7rem', color: isDark ? '#38bdf8' : '#0369a1', fontWeight: 700 }}>
                          Canned Responses & Makro Tiket
                        </span>
                      </div>
                    </div>

                    <span style={{
                      fontSize: '0.64rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.5rem',
                      borderRadius: '999px',
                      backgroundColor: isDark ? 'rgba(56, 189, 248, 0.2)' : 'rgba(3, 105, 161, 0.1)',
                      color: isDark ? '#38bdf8' : '#0369a1',
                      border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(3, 105, 161, 0.2)'}`,
                      whiteSpace: 'nowrap'
                    }}>
                      {cannedTemplates.length} Template
                    </span>
                  </div>

                  <p style={{
                    margin: '0 0 0.85rem 0',
                    fontSize: '0.73rem',
                    color: theme.textSecondary,
                    lineHeight: 1.45
                  }}>
                    Kumpulan template jawaban live chat, makro penanganan masalah, dan standarisasi respon operasional staf CS platform.
                  </p>

                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.65rem',
                    borderTop: `1px solid ${theme.border}`,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    color: isDark ? '#38bdf8' : '#0369a1'
                  }}>
                    <span>Buka Template CS</span>
                    <div style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '0.5rem',
                      backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(2, 132, 199, 0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <ChevronRight size={15} />
                    </div>
                  </div>
                </div>
                )}

                {/* Master Option 3: Mitra Rekber Syariah (rekbersyariah.com) */}
                {canManageSystemSettings && (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setMasterSubView('rekber');
                    updatePlatformUrl('master_data', null, 'rekber');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setMasterSubView('rekber');
                      updatePlatformUrl('master_data', null, 'rekber');
                    }
                  }}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    padding: '1rem',
                    borderRadius: '1rem',
                    backgroundColor: theme.card,
                    border: `1.5px solid ${isDark ? 'rgba(16, 185, 129, 0.35)' : 'rgba(16, 185, 129, 0.25)'}`,
                    cursor: 'pointer',
                    transition: 'all 0.18s ease',
                    boxShadow: isDark ? '0 4px 14px rgba(0,0,0,0.2)' : '0 2px 8px rgba(0,0,0,0.03)',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <div style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '0.8rem',
                        backgroundColor: isDark ? 'rgba(16, 185, 129, 0.18)' : 'rgba(16, 185, 129, 0.12)',
                        border: `1px solid ${isDark ? 'rgba(16, 185, 129, 0.4)' : 'rgba(16, 185, 129, 0.25)'}`,
                        color: isDark ? '#34d399' : '#047857',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <ShieldCheck size={20} />
                      </div>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 800, color: theme.textPrimary }}>
                          Mitra Rekber Syariah
                        </h4>
                        <span style={{ fontSize: '0.7rem', color: isDark ? '#34d399' : '#047857', fontWeight: 700 }}>
                          Integrasi Escrow Amanah
                        </span>
                      </div>
                    </div>

                    <span style={{
                      fontSize: '0.65rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.5rem',
                      borderRadius: '999px',
                      backgroundColor: googleSettings.rekber_enabled !== '0'
                        ? (isDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(16, 185, 129, 0.1)')
                        : (isDark ? 'rgba(239, 68, 68, 0.2)' : 'rgba(239, 68, 68, 0.1)'),
                      color: googleSettings.rekber_enabled !== '0' ? (isDark ? '#34d399' : '#047857') : (isDark ? '#fca5a5' : '#b91c1c'),
                      border: `1px solid ${googleSettings.rekber_enabled !== '0' ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                      whiteSpace: 'nowrap',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem'
                    }}>
                      <span aria-hidden="true" style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'currentColor', display: 'inline-block' }} />
                      <span>{googleSettings.rekber_enabled !== '0' ? 'Aktif' : 'Nonaktif'}</span>
                    </span>
                  </div>

                  <p style={{
                    margin: '0 0 0.85rem 0',
                    fontSize: '0.73rem',
                    color: theme.textSecondary,
                    lineHeight: 1.45
                  }}>
                    Kelola URL website resmi rekbersyariah.com, kontak WhatsApp resmi admin rekber, dan kustomisasi template pesan WhatsApp transaksi aman.
                  </p>

                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.65rem',
                    borderTop: `1px solid ${theme.border}`,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    color: isDark ? '#34d399' : '#047857'
                  }}>
                    <span>Buka Pengaturan Rekber</span>
                    <div style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '0.5rem',
                      backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <ChevronRight size={15} />
                    </div>
                  </div>
                </div>
                )}

                {/* Master Option 4: Kontak Resmi Platform (WhatsApp & Email Bantuan) */}
                {canManageSystemSettings && (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setMasterSubView('company');
                    updatePlatformUrl('master_data', null, 'company');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setMasterSubView('company');
                      updatePlatformUrl('master_data', null, 'company');
                    }
                  }}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    padding: '1rem',
                    borderRadius: '1rem',
                    backgroundColor: theme.card,
                    border: `1.5px solid ${isDark ? 'rgba(37, 99, 235, 0.35)' : 'rgba(37, 99, 235, 0.25)'}`,
                    cursor: 'pointer',
                    transition: 'all 0.18s ease',
                    boxShadow: isDark ? '0 4px 14px rgba(0,0,0,0.2)' : '0 2px 8px rgba(0,0,0,0.03)',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <div style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '0.8rem',
                        backgroundColor: isDark ? 'rgba(37, 99, 235, 0.18)' : 'rgba(37, 99, 235, 0.12)',
                        border: `1px solid ${isDark ? 'rgba(37, 99, 235, 0.4)' : 'rgba(37, 99, 235, 0.25)'}`,
                        color: isDark ? '#93c5fd' : '#1d4ed8',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <Building2 size={20} />
                      </div>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 800, color: theme.textPrimary }}>
                          Profil Perusahaan &amp; Kontak
                        </h4>
                        <span style={{ fontSize: '0.7rem', color: isDark ? '#93c5fd' : '#1d4ed8', fontWeight: 700 }}>
                          PT, Alamat, Telp, WA &amp; Copyright
                        </span>
                      </div>
                    </div>

                    <span style={{
                      fontSize: '0.65rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.5rem',
                      borderRadius: '999px',
                      backgroundColor: isDark ? 'rgba(37, 99, 235, 0.2)' : 'rgba(37, 99, 235, 0.1)',
                      color: isDark ? '#93c5fd' : '#1d4ed8',
                      border: '1px solid rgba(37, 99, 235, 0.3)',
                      whiteSpace: 'nowrap'
                    }}>
                      Identitas Pusat
                    </span>
                  </div>

                  <p style={{
                    fontSize: '0.74rem',
                    color: theme.textSecondary,
                    lineHeight: 1.45,
                    margin: '0 0 0.85rem 0'
                  }}>
                    Atur nama brand, PT, alamat kantor, telepon, WhatsApp, email, jam operasional, dan hak cipta footer secara dinamis.
                  </p>

                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.65rem',
                    borderTop: `1px solid ${theme.border}`,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    color: isDark ? '#93c5fd' : '#1d4ed8'
                  }}>
                    <span>Kelola Profil &amp; Kontak</span>
                    <div style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '0.5rem',
                      backgroundColor: isDark ? 'rgba(37, 99, 235, 0.15)' : 'rgba(37, 99, 235, 0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <ChevronRight size={15} />
                    </div>
                  </div>
                </div>
                )}

                {/* 5. Kebijakan & Legalitas Platform Card */}
                {canManageSystemSettings && (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setMasterSubView('policies');
                    updatePlatformUrl('master_data', null, 'policies');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setMasterSubView('policies');
                      updatePlatformUrl('master_data', null, 'policies');
                    }
                  }}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    padding: '1rem',
                    borderRadius: '1rem',
                    backgroundColor: theme.card,
                    border: `1.5px solid ${isDark ? 'rgba(16, 185, 129, 0.35)' : 'rgba(16, 185, 129, 0.25)'}`,
                    cursor: 'pointer',
                    transition: 'all 0.18s ease',
                    boxShadow: isDark ? '0 4px 14px rgba(0,0,0,0.2)' : '0 2px 8px rgba(0,0,0,0.03)',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <div style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '0.8rem',
                        backgroundColor: isDark ? 'rgba(16, 185, 129, 0.18)' : 'rgba(16, 185, 129, 0.12)',
                        border: `1px solid ${isDark ? 'rgba(16, 185, 129, 0.4)' : 'rgba(16, 185, 129, 0.25)'}`,
                        color: isDark ? '#34d399' : '#047857',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <Scale size={20} />
                      </div>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 800, color: theme.textPrimary }}>
                          Kebijakan &amp; Legalitas Platform
                        </h4>
                        <span style={{ fontSize: '0.7rem', color: isDark ? '#34d399' : '#047857', fontWeight: 700 }}>
                          6 Pilar Regulasi &amp; Kontrol Versi
                        </span>
                      </div>
                    </div>

                    <span style={{
                      fontSize: '0.65rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.5rem',
                      borderRadius: '999px',
                      backgroundColor: isDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(16, 185, 129, 0.1)',
                      color: isDark ? '#34d399' : '#047857',
                      border: '1px solid rgba(16, 185, 129, 0.3)',
                      whiteSpace: 'nowrap'
                    }}>
                      6 Dokumen
                    </span>
                  </div>

                  <p style={{
                    fontSize: '0.74rem',
                    color: theme.textSecondary,
                    lineHeight: 1.45,
                    margin: '0 0 0.85rem 0'
                  }}>
                    Kelola Syarat Layanan, Komoditas Terlarang, Privasi &amp; Telemetri B2B (UU PDP), Moderasi 4 Tingkat, Transaksi Rekber, dan Langganan Merchant.
                  </p>

                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.65rem',
                    borderTop: `1px solid ${theme.border}`,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    color: isDark ? '#34d399' : '#047857'
                  }}>
                    <span>Buka Pengaturan Kebijakan</span>
                    <div style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '0.5rem',
                      backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <ChevronRight size={15} />
                    </div>
                  </div>
                </div>
                )}
              </div>

                {/* 6. Master FAQ & Pertanyaan Umum Card */}
                {canManageSystemSettings && (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setMasterSubView('faq');
                    updatePlatformUrl('master_data', null, 'faq');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setMasterSubView('faq');
                      updatePlatformUrl('master_data', null, 'faq');
                    }
                  }}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    padding: '1rem',
                    borderRadius: '1rem',
                    backgroundColor: theme.card,
                    border: `1.5px solid ${isDark ? 'rgba(245, 158, 11, 0.35)' : 'rgba(245, 158, 11, 0.25)'}`,
                    cursor: 'pointer',
                    transition: 'all 0.18s ease',
                    boxShadow: isDark ? '0 4px 14px rgba(0,0,0,0.2)' : '0 2px 8px rgba(0,0,0,0.03)',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <div style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '0.8rem',
                        backgroundColor: isDark ? 'rgba(245, 158, 11, 0.18)' : 'rgba(245, 158, 11, 0.12)',
                        border: `1px solid ${isDark ? 'rgba(245, 158, 11, 0.4)' : 'rgba(245, 158, 11, 0.25)'}`,
                        color: isDark ? '#fbbf24' : '#92400e',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <HelpCircle size={20} />
                      </div>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 800, color: theme.textPrimary }}>
                          Master FAQ &amp; Tanya Jawab
                        </h4>
                        <span style={{ fontSize: '0.7rem', color: isDark ? '#fbbf24' : '#92400e', fontWeight: 700 }}>
                          Pertanyaan Umum Landing Page
                        </span>
                      </div>
                    </div>
                  </div>
                  <p style={{ fontSize: '0.74rem', color: theme.textSecondary, lineHeight: 1.45, margin: '0 0 0.85rem 0' }}>
                    Kelola, urutkan, dan aktifkan daftar tanya jawab umum yang tampil di halaman depan semua perangkat.
                  </p>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.65rem',
                    borderTop: `1px solid ${theme.border}`,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    color: isDark ? '#fbbf24' : '#92400e'
                  }}>
                    <span>Buka Master FAQ</span>
                    <div style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '0.5rem',
                      backgroundColor: isDark ? 'rgba(245, 158, 11, 0.15)' : 'rgba(245, 158, 11, 0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <ChevronRight size={15} />
                    </div>
                  </div>
                </div>
                )}

                {/* 7. Branding & Logo Platform Card */}
                {(canManageSystemSettings || canAccessMasterData) && (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setMasterSubView('branding');
                    updatePlatformUrl('master_data', null, 'branding');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setMasterSubView('branding');
                      updatePlatformUrl('master_data', null, 'branding');
                    }
                  }}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    padding: '1rem',
                    borderRadius: '1rem',
                    backgroundColor: theme.card,
                    border: `1.5px solid ${isDark ? 'rgba(14, 165, 233, 0.35)' : 'rgba(14, 165, 233, 0.25)'}`,
                    cursor: 'pointer',
                    transition: 'all 0.18s ease',
                    boxShadow: isDark ? '0 4px 14px rgba(0,0,0,0.2)' : '0 2px 8px rgba(0,0,0,0.03)',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <div style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '0.8rem',
                        backgroundColor: isDark ? 'rgba(14, 165, 233, 0.18)' : 'rgba(14, 165, 233, 0.12)',
                        border: `1px solid ${isDark ? 'rgba(14, 165, 233, 0.4)' : 'rgba(14, 165, 233, 0.25)'}`,
                        color: isDark ? '#38bdf8' : '#0369a1',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <ImageIcon size={20} />
                      </div>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 800, color: theme.textPrimary }}>
                          Branding &amp; Logo Platform
                        </h4>
                        <span style={{ fontSize: '0.7rem', color: isDark ? '#38bdf8' : '#0369a1', fontWeight: 700 }}>
                          Logo Header, Favicon &amp; Email
                        </span>
                      </div>
                    </div>
                  </div>
                  <p style={{ fontSize: '0.74rem', color: theme.textSecondary, lineHeight: 1.45, margin: '0 0 0.85rem 0' }}>
                    Unggah logo terang/gelap, favicon browser, dan identitas visual untuk email resmi platform.
                  </p>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.65rem',
                    borderTop: `1px solid ${theme.border}`,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    color: isDark ? '#38bdf8' : '#0369a1'
                  }}>
                    <span>Buka Branding &amp; Logo</span>
                    <div style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '0.5rem',
                      backgroundColor: isDark ? 'rgba(14, 165, 233, 0.15)' : 'rgba(14, 165, 233, 0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <ChevronRight size={15} />
                    </div>
                  </div>
                </div>
                )}

              {/* Extensibility & Scalability Information Card */}
              <div style={{
                padding: '0.75rem 0.9rem',
                borderRadius: '0.85rem',
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.02)',
                border: `1px dashed ${theme.border}`,
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem'
              }}>
                <Layers size={17} style={{ color: theme.textMuted, flexShrink: 0 }} />
                <div style={{ fontSize: '0.68rem', color: theme.textSecondary, lineHeight: 1.35 }}>
                  <span style={{ fontWeight: 700, color: theme.textPrimary }}>Arsitektur Master Modular: </span>
                  Data master baru seperti Master Kategori, Alasan Laporan, dan Pengaturan Sistem dapat ditambahkan langsung ke menu ini tanpa merombak navigasi tab.
                </div>
              </div>
            </div>
          )}

          {!canManageSystemSettings && masterSubView !== 'menu' && masterSubView !== 'templates' && (
            <AccessDeniedPanel
              moduleName="Pengaturan Master Sistem"
              roleSlug={roleSlug}
              isDark={isDark}
              onBack={() => {
                setMasterSubView('menu');
                updatePlatformUrl('master_data', null, null);
              }}
              backLabel="Kembali ke Data Master"
            />
          )}

          {/* SUB-VIEW 1: DOMAIN WHITELIST */}
          {canManageSystemSettings && masterSubView === 'domains' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
              <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul...</div>}><AdminSafeDomainsManagement
                token={token}
                themeMode={themeMode}
                onClose={() => {
                  setMasterSubView('menu');
                  updatePlatformUrl('master_data', null, null);
                }}
              /></React.Suspense>
            </div>
          )}

          {/* SUB-VIEW 2: MASTER CANNED RESPONSES (TEMPLATE CS) */}
          {canManageSupportTemplates && masterSubView === 'templates' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {/* Search Bar & Action Buttons */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <Search size={15} style={{ position: 'absolute', left: '0.9rem', color: isDark ? '#94a3b8' : '#64748b', pointerEvents: 'none' }} />
                  <input
                    type="text"
                    className={`search-input ${isDark ? 'dark-input' : 'light-input'}`}
                    value={templateSearchQuery}
                    onChange={(e) => setTemplateSearchQuery(e.target.value)}
                    placeholder="Cari judul, shortcut (/salam), atau isi..."
                    style={{
                      width: '100%',
                      minHeight: '44px',
                      padding: '0.65rem 2.75rem 0.65rem 2.5rem',
                      borderRadius: '0.85rem',
                      backgroundColor: isDark ? '#0f172a' : '#ffffff',
                      border: `1.5px solid ${isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)'}`,
                      color: isDark ? '#f8fafc' : '#0f172a',
                      fontSize: '0.82rem',
                      fontWeight: 500,
                      outline: 'none',
                      boxShadow: isDark ? '0 2px 8px rgba(0,0,0,0.3)' : '0 2px 8px rgba(0,0,0,0.04)',
                      boxSizing: 'border-box'
                    }}
                  />
                  {templateSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setTemplateSearchQuery('')}
                      aria-label="Bersihkan pencarian template"
                      style={{
                        position: 'absolute',
                        right: '0.15rem',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        minWidth: '44px',
                        minHeight: '44px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'none',
                        border: 'none',
                        color: isDark ? '#94a3b8' : '#475569',
                        cursor: 'pointer'
                      }}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {/* Mobile Dropdown: Option Picker Bottom Sheet Modal */}
                <div>
                  <MobileCustomSelect
                    value={templateCategoryFilter}
                    onChange={(val) => {
                      setTemplateCategoryFilter(val);
                      setTemplatePage(1);
                    }}
                    options={mobileTemplateCategoryOptions}
                    title="Kategori Template CS"
                    subtitle="Menampilkan kategori template balasan yang tersedia"
                    placeholder="Pilih Kategori..."
                    icon={<Filter size={15} />}
                  />
                </div>
              </div>

              {/* Template Cards List */}
              {loadingTemplates ? (
                <div style={{ padding: '3rem', textAlign: 'center', color: theme.textSecondary }}>
                  <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 0.5rem', display: 'block', color: isDark ? '#38bdf8' : '#0284c7' }} />
                  <span style={{ fontSize: '0.8rem' }}>Memuat master template...</span>
                </div>
              ) : cannedTemplates.length === 0 ? (
                <div style={{
                  padding: '2.5rem 1rem',
                  textAlign: 'center',
                  backgroundColor: theme.surface,
                  borderRadius: '1rem',
                  border: `1px dashed ${theme.border}`,
                  color: theme.textMuted
                }}>
                  <Zap size={32} style={{ margin: '0 auto 0.5rem', display: 'block', opacity: 0.3 }} />
                  <strong style={{ fontSize: '0.88rem', display: 'block', marginBottom: '0.25rem', color: theme.textPrimary }}>
                    Tidak Ada Template
                  </strong>
                  <p style={{ fontSize: '0.76rem', margin: '0 0 0.85rem', color: theme.textSecondary }}>
                    Belum ada template pada kategori atau kata kunci ini.
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenCreateTemplate}
                    style={{
                      minHeight: '44px',
                      padding: '0.45rem 0.9rem',
                      borderRadius: '0.5rem',
                      backgroundColor: '#0369a1',
                      border: 'none',
                      color: '#ffffff',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    + Tambah Template
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  {cannedTemplates.map((tmpl: any) => {
                    const catColors: Record<string, { bg: string; text: string; label: string }> = {
                      general: { bg: 'rgba(56, 189, 248, 0.15)', text: isDark ? '#38bdf8' : '#0369a1', label: 'Umum' },
                      billing: { bg: 'rgba(16, 185, 129, 0.15)', text: isDark ? '#34d399' : '#047857', label: 'Keuangan' },
                      technical: { bg: 'rgba(245, 158, 11, 0.15)', text: isDark ? '#fbbf24' : '#92400e', label: 'Teknis' },
                      closing: { bg: 'rgba(168, 85, 247, 0.15)', text: isDark ? '#d8b4fe' : '#7e22ce', label: 'Penutupan' },
                      account: { bg: 'rgba(244, 63, 94, 0.15)', text: isDark ? '#fda4af' : '#be123c', label: 'Akun' }
                    };
                    const catInfo = catColors[tmpl.category] || { bg: 'rgba(148, 163, 184, 0.15)', text: isDark ? '#cbd5e1' : '#475569', label: tmpl.category };

                    return (
                      <div
                        key={tmpl.id}
                        style={{
                          backgroundColor: theme.surface,
                          border: `1px solid ${tmpl.is_active !== false ? theme.border : 'rgba(148, 163, 184, 0.2)'}`,
                          borderRadius: '0.95rem',
                          padding: '0.95rem',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.65rem',
                          opacity: tmpl.is_active !== false ? 1 : 0.65,
                          boxShadow: theme.cardShadow
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.4rem' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', minWidth: 0, flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                              <span style={{
                                fontSize: '0.62rem',
                                fontWeight: 800,
                                padding: '0.1rem 0.45rem',
                                borderRadius: '999px',
                                backgroundColor: catInfo.bg,
                                color: catInfo.text
                              }}>
                                {catInfo.label}
                              </span>

                              {tmpl.shortcut && (
                                <span style={{
                                  fontSize: '0.62rem',
                                  fontWeight: 800,
                                  padding: '0.1rem 0.4rem',
                                  borderRadius: '0.35rem',
                                  backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(3, 105, 161, 0.1)',
                                  color: isDark ? '#38bdf8' : '#0369a1'
                                }}>
                                  /{tmpl.shortcut}
                                </span>
                              )}

                              <span style={{
                                fontSize: '0.58rem',
                                fontWeight: 700,
                                padding: '0.08rem 0.35rem',
                                borderRadius: '0.3rem',
                                backgroundColor: tmpl.is_active !== false ? 'rgba(16, 185, 129, 0.12)' : 'rgba(148, 163, 184, 0.12)',
                                color: tmpl.is_active !== false ? (isDark ? '#34d399' : '#047857') : (isDark ? '#cbd5e1' : '#475569')
                              }}>
                                {tmpl.is_active !== false ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </div>

                            <strong style={{ fontSize: '0.86rem', color: theme.textPrimary, fontWeight: 800, marginTop: '0.15rem' }}>
                              {tmpl.title}
                            </strong>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexShrink: 0 }}>
                            <button
                              type="button"
                              onClick={() => handleToggleTemplateActive(tmpl)}
                              aria-label={tmpl.is_active !== false ? `Nonaktifkan template ${tmpl.title}` : `Aktifkan template ${tmpl.title}`}
                              style={{
                                minWidth: '44px',
                                minHeight: '44px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                borderRadius: '0.5rem',
                                backgroundColor: theme.cardAlt,
                                border: `1px solid ${theme.border}`,
                                color: tmpl.is_active !== false ? (isDark ? '#34d399' : '#047857') : (isDark ? '#94a3b8' : '#475569'),
                                cursor: 'pointer'
                              }}
                              title={tmpl.is_active !== false ? 'Nonaktifkan' : 'Aktifkan'}
                            >
                              {tmpl.is_active !== false ? <Check size={14} /> : <X size={14} />}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEditTemplate(tmpl)}
                              aria-label={`Edit template ${tmpl.title}`}
                              style={{
                                minWidth: '44px',
                                minHeight: '44px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                borderRadius: '0.5rem',
                                backgroundColor: theme.cardAlt,
                                border: `1px solid ${theme.border}`,
                                color: isDark ? '#38bdf8' : '#0369a1',
                                cursor: 'pointer'
                              }}
                              title="Edit Template"
                            >
                              <Sliders size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTemplate(tmpl.id, tmpl.title)}
                              aria-label={`Hapus template ${tmpl.title}`}
                              style={{
                                minWidth: '44px',
                                minHeight: '44px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                borderRadius: '0.5rem',
                                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                border: '1px solid rgba(239, 68, 68, 0.25)',
                                color: isDark ? '#fca5a5' : '#b91c1c',
                                cursor: 'pointer'
                              }}
                              title="Hapus Template"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>

                        {/* Template Content Box */}
                        <div style={{
                          padding: '0.65rem 0.75rem',
                          borderRadius: '0.65rem',
                          backgroundColor: theme.cardAlt,
                          border: `1px solid ${theme.border}`,
                          fontSize: '0.78rem',
                          color: theme.textSecondary,
                          lineHeight: 1.45,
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

              {/* Server-Side Pagination Controls for Template CS */}
              {templatePagination.total_pages > 1 && (
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.65rem',
                  padding: '0.95rem 1rem',
                  marginTop: '0.75rem',
                  backgroundColor: isDark ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.02)',
                  borderRadius: '0.95rem',
                  border: `1px solid ${theme.border}`,
                  boxSizing: 'border-box',
                  width: '100%'
                }}>
                  {/* Row 1: Pagination Buttons */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', width: '100%', justifyContent: 'center' }}>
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
                        gap: '0.3rem',
                        minHeight: '44px',
                        padding: '0.45rem 0.85rem',
                        borderRadius: '0.65rem',
                        border: `1px solid ${theme.border}`,
                        backgroundColor: theme.cardAlt,
                        color: templatePage <= 1 ? theme.textMuted : theme.textPrimary,
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: templatePage <= 1 ? 'not-allowed' : 'pointer',
                        opacity: templatePage <= 1 ? 0.45 : 1,
                        transition: 'all 0.15s ease',
                        boxShadow: isDark ? '0 1px 4px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.05)'
                      }}
                    >
                      <ChevronLeft size={15} />
                      <span>Sebelumnya</span>
                    </button>

                    <div style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      minWidth: '58px',
                      minHeight: '44px',
                      padding: '0.45rem 0.75rem',
                      borderRadius: '0.65rem',
                      backgroundColor: isDark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(3, 105, 161, 0.1)',
                      border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(3, 105, 161, 0.25)'}`,
                      color: isDark ? '#38bdf8' : '#0369a1',
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      letterSpacing: '0.02em'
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
                        gap: '0.3rem',
                        minHeight: '44px',
                        padding: '0.45rem 0.85rem',
                        borderRadius: '0.65rem',
                        border: `1px solid ${theme.border}`,
                        backgroundColor: theme.cardAlt,
                        color: templatePage >= templatePagination.total_pages ? theme.textMuted : theme.textPrimary,
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: templatePage >= templatePagination.total_pages ? 'not-allowed' : 'pointer',
                        opacity: templatePage >= templatePagination.total_pages ? 0.45 : 1,
                        transition: 'all 0.15s ease',
                        boxShadow: isDark ? '0 1px 4px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.05)'
                      }}
                    >
                      <span>Berikutnya</span>
                      <ChevronRight size={15} />
                    </button>
                  </div>

                  {/* Row 2: Clean Info Row */}
                  <div style={{
                    fontSize: '0.74rem',
                    color: theme.textMuted,
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem'
                  }}>
                    {(() => {
                      const totalCount = Number(templatePagination.total ?? cannedTemplates.length);
                      const startIdx = totalCount > 0 ? ((templatePage - 1) * templateLimit) + 1 : 0;
                      const endIdx = Math.min(templatePage * templateLimit, totalCount);
                      return (
                        <span>
                          Menampilkan <strong style={{ color: theme.textPrimary, fontWeight: 700 }}>{startIdx} - {endIdx}</strong> dari <strong style={{ color: theme.textPrimary, fontWeight: 700 }}>{totalCount}</strong> template
                        </span>
                      );
                    })()}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SUB-VIEW 3: MASTER REKBER SYARIAH (INTEGRASI ESCROW RESMI) */}
          {canManageSystemSettings && masterSubView === 'rekber' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {/* Security Advisory Callout */}
              <div style={{
                padding: '0.85rem 1rem',
                borderRadius: '0.85rem',
                backgroundColor: isDark ? 'rgba(16, 185, 129, 0.08)' : 'rgba(16, 185, 129, 0.06)',
                border: '1px solid rgba(16, 185, 129, 0.25)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.65rem'
              }}>
                <div style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '0.6rem',
                  backgroundColor: 'rgba(16, 185, 129, 0.15)',
                  color: '#10b981',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <Lock size={15} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <strong style={{ fontSize: '0.78rem', color: isDark ? '#34d399' : '#047857' }}>
                    Otoritas Terpusat Platform
                  </strong>
                  <p style={{ margin: 0, fontSize: '0.72rem', color: theme.textSecondary, lineHeight: 1.4 }}>
                    Platform Catavor bermitra resmi eksklusif dengan <strong>rekbersyariah.com</strong>. Layanan Rekber Syariah aktif untuk 6 tipe katalog: <strong>Barang Fisik, Menu Kuliner, Item Digital, Jasa & Layanan, Tanaman, dan Hewan</strong> (Properti otomatis dikecualikan via Notaris/PPAT).
                  </p>
                </div>
              </div>

              {/* Main Configuration Form */}
              <form onSubmit={handleSaveRekberSettings} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {/* 1. MASTER TOGGLE & CREDENTIALS CARD */}
                <div style={{
                  padding: '1rem',
                  borderRadius: '1rem',
                  backgroundColor: theme.surface,
                  border: `1px solid ${theme.border}`,
                  boxShadow: theme.cardShadow,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.95rem'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.75rem', borderBottom: `1px solid ${theme.border}` }}>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '0.85rem', fontWeight: 800, color: theme.textPrimary }}>
                        Status Master Layanan Rekber
                      </h4>
                      <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.7rem', color: theme.textSecondary }}>
                        Kontrol global izin transaksi Rekber Syariah
                      </p>
                    </div>

                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                      <span style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        padding: '0.15rem 0.5rem',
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
                        onChange={(e) => setGoogleSettings((prev: any) => ({
                          ...prev,
                          rekber_enabled: e.target.checked ? '1' : '0'
                        }))}
                        style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#10b981' }}
                      />
                    </label>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    {/* Partner Name */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                      <label style={{ fontSize: '0.74rem', fontWeight: 700, color: theme.textPrimary }}>
                        Nama Layanan Mitra
                      </label>
                      <input
                        type="text"
                        value={googleSettings.rekber_partner_name || 'Rekber Syariah'}
                        onChange={(e) => setGoogleSettings((prev: any) => ({
                          ...prev,
                          rekber_partner_name: e.target.value
                        }))}
                        placeholder="Contoh: Rekber Syariah"
                        className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                        style={{
                          width: '100%',
                          minHeight: '44px',
                          padding: '0.6rem 0.75rem',
                          borderRadius: '0.65rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : '#ffffff',
                          color: theme.textPrimary,
                          fontSize: '0.78rem',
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
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <label style={{ fontSize: '0.74rem', fontWeight: 700, color: theme.textPrimary }}>
                          Alamat Website Resmi Mitra
                        </label>
                        <a
                          href={safeTestRekberHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.2rem',
                            minHeight: '44px',
                            padding: '0 0.35rem',
                            fontSize: '0.72rem',
                            color: isDark ? '#34d399' : '#047857',
                            fontWeight: 700,
                            textDecoration: 'none'
                          }}
                        >
                          <span>Tes Buka</span>
                          <ExternalLink size={11} />
                        </a>
                      </div>
                      <input
                        type="text"
                        inputMode="url"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        value={googleSettings.rekber_website_url !== undefined ? googleSettings.rekber_website_url : 'https://rekbersyariah.com'}
                        onChange={(e) => setGoogleSettings((prev: any) => ({
                          ...prev,
                          rekber_website_url: e.target.value
                        }))}
                        placeholder="https://rekbersyariah.com"
                        className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                        style={{
                          width: '100%',
                          minHeight: '44px',
                          padding: '0.6rem 0.75rem',
                          borderRadius: '0.65rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : '#ffffff',
                          color: theme.textPrimary,
                          fontSize: '0.78rem',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>
                      );
                    })()}

                    {/* Official Admin WhatsApp Number */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                      <label style={{ fontSize: '0.74rem', fontWeight: 700, color: theme.textPrimary }}>
                        Nomor WhatsApp Resmi Admin Rekber
                      </label>
                      <input
                        type="tel"
                        inputMode="tel"
                        value={formatPhoneInputText(googleSettings.rekber_wa_number || '')}
                        onChange={(e) => {
                          applyPhoneInputWithCaret(e.currentTarget, e.target.value, (formatted) =>
                            setGoogleSettings((prev: any) => ({
                              ...prev,
                              rekber_wa_number: formatted.replace(/[^0-9]/g, '')
                            }))
                          );
                        }}
                        placeholder="Contoh: 62 811 2202 27 (Default resmi)"
                        className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                        style={{
                          width: '100%',
                          minHeight: '44px',
                          padding: '0.6rem 0.75rem',
                          borderRadius: '0.65rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : '#ffffff',
                          color: theme.textPrimary,
                          fontSize: '0.78rem',
                          fontVariantNumeric: 'tabular-nums',
                          letterSpacing: '0.02em',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                      <span style={{ fontSize: '0.67rem', color: theme.textMuted }}>
                        Format internasional diawali 62 (contoh: 62 812 3456 7890). Spasi tampil otomatis untuk memudahkan verifikasi.
                      </span>
                    </div>

                    {/* Partner Logo / Icon */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      <label style={{ fontSize: '0.74rem', fontWeight: 700, color: theme.textPrimary, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <ImageIcon size={14} style={{ color: '#10b981' }} />
                        <span>Logo / Ikon Resmi Partner Rekber</span>
                      </label>

                      <div style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.75rem',
                        padding: '0.75rem',
                        borderRadius: '0.75rem',
                        backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : '#f8fafc',
                        border: `1px dashed ${theme.border}`
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          {/* Live Preview Box */}
                          <div style={{
                            width: '56px',
                            height: '56px',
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
                              isDark={isDark}
                              title={googleSettings.rekber_logo_url ? "Logo Partner Rekber" : "Logo mitra belum diunggah"}
                            />
                          </div>

                          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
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
                            <div style={{ display: 'flex', gap: '0.4rem' }}>
                              <button
                                type="button"
                                onClick={() => rekberLogoInputRef.current?.click()}
                                disabled={isUploadingRekberLogo}
                                className="btn-portal-secondary"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem',
                                  minHeight: '44px',
                                  padding: '0.4rem 0.85rem',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  borderRadius: '0.5rem',
                                  cursor: isUploadingRekberLogo ? 'not-allowed' : 'pointer'
                                }}
                              >
                                {isUploadingRekberLogo ? (
                                  <>
                                    <Loader2 size={12} className="animate-spin" />
                                    <span>Mengunggah...</span>
                                  </>
                                ) : (
                                  <>
                                    <Upload size={12} />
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
                                  className="btn-portal-secondary"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.3rem',
                                    minHeight: '44px',
                                    padding: '0.4rem 0.75rem',
                                    fontSize: '0.72rem',
                                    color: isDark ? '#fca5a5' : '#b91c1c',
                                    borderRadius: '0.5rem',
                                    border: '1px solid rgba(239, 68, 68, 0.3)'
                                  }}
                                >
                                  <Trash2 size={12} />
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
                          className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                          style={{
                            width: '100%',
                            minHeight: '44px',
                            padding: '0.45rem 0.75rem',
                            borderRadius: '0.5rem',
                            border: `1px solid ${theme.border}`,
                            backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : '#ffffff',
                            color: theme.textPrimary,
                            fontSize: '0.73rem',
                            outline: 'none',
                            boxSizing: 'border-box'
                          }}
                        />

                        <span style={{ fontSize: '0.65rem', color: theme.textMuted }}>
                          Tampil di Landing Page platform (section Transaksi Aman) dan modal info rekber.
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. DYNAMIC MESSAGE TEMPLATES CARD */}
                <div style={{
                  padding: '1rem',
                  borderRadius: '1rem',
                  backgroundColor: theme.surface,
                  border: `1px solid ${theme.border}`,
                  boxShadow: theme.cardShadow,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem'
                }}>
                  <div>
                    <h4 style={{ margin: 0, fontSize: '0.85rem', fontWeight: 800, color: theme.textPrimary }}>
                      Format Template Pesan WhatsApp
                    </h4>
                    <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.7rem', color: theme.textSecondary }}>
                      Template teks pesan yang otomatis terisi saat pembeli mengklik transaksi Rekber
                    </p>
                  </div>

                  {/* Variables Reference */}
                  <div style={{
                    padding: '0.65rem 0.85rem',
                    borderRadius: '0.65rem',
                    backgroundColor: isDark ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.02)',
                    border: `1px dashed ${theme.border}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.35rem'
                  }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 700, color: theme.textPrimary, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                      <Tag size={12} style={{ color: '#0284c7' }} />
                      <span>Variabel Dinamis:</span>
                    </span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                      {[
                        { code: '{item_name}', icon: <ShoppingBag size={10} /> },
                        { code: '{item_price}', icon: <DollarSign size={10} /> },
                        { code: '{item_type_label}', icon: <Layers size={10} /> },
                        { code: '{store_title}', icon: <Store size={10} /> },
                        { code: '{rekber_website_url}', icon: <Globe size={10} /> },
                        { code: '{rekber_website_domain}', icon: <LinkIcon size={10} /> },
                        { code: '{rekber_wa_number}', icon: <PhoneCall size={10} /> },
                        { code: '{rekber_wa_section}', icon: <ShieldCheck size={10} /> },
                      ].map((item, idx) => (
                        <span
                          key={idx}
                          style={{
                            fontSize: '0.64rem',
                            fontWeight: 600,
                            padding: '0.15rem 0.4rem',
                            borderRadius: '0.35rem',
                            backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(3, 105, 161, 0.08)',
                            color: isDark ? '#38bdf8' : '#0369a1',
                            border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(3, 105, 161, 0.2)'}`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem'
                          }}
                        >
                          <span style={{ opacity: 0.85, display: 'flex', alignItems: 'center' }}>{item.icon}</span>
                          <code>{item.code}</code>
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Template Tabs: 6 Allowed Types */}
                  <div style={{ display: 'flex', gap: '0.35rem', borderBottom: `1px solid ${theme.border}`, paddingBottom: '0.4rem', overflowX: 'auto' }}>
                    {[
                      { key: 'physical', label: 'Fisik', icon: <Package size={13} /> },
                      { key: 'food', label: 'Kuliner', icon: <Utensils size={13} /> },
                      { key: 'digital', label: 'Digital', icon: <FileCode size={13} /> },
                      { key: 'service', label: 'Jasa', icon: <Briefcase size={13} /> },
                      { key: 'plant', label: 'Tanaman', icon: <Sprout size={13} /> },
                      { key: 'fauna', label: 'Hewan', icon: <PawPrint size={13} /> },
                    ].map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setRekberActiveTemplateTab(tab.key as any)}
                        style={{
                          minHeight: '44px',
                          padding: '0.35rem 0.75rem',
                          borderRadius: '0.5rem',
                          border: 'none',
                          backgroundColor: rekberActiveTemplateTab === tab.key
                            ? (isDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(16, 185, 129, 0.12)')
                            : 'transparent',
                          color: rekberActiveTemplateTab === tab.key ? (isDark ? '#34d399' : '#047857') : theme.textSecondary,
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem'
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center' }}>{tab.icon}</span>
                        <span>{tab.label}</span>
                      </button>
                    ))}
                  </div>

                  {/* Active Textarea per Catalog Type */}
                  <div>
                    {rekberActiveTemplateTab === 'physical' && (
                      <textarea
                        rows={5}
                        value={googleSettings.rekber_template_physical || googleSettings.rekber_template_general || ''}
                        onChange={(e) => setGoogleSettings((prev: any) => ({
                          ...prev,
                          rekber_template_physical: e.target.value,
                          rekber_template_general: e.target.value,
                        }))}
                        placeholder={REKBER_FACTORY_DEFAULTS.rekber_template_physical}
                        className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                        style={{
                          width: '100%',
                          padding: '0.65rem',
                          borderRadius: '0.65rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: isDark ? 'rgba(0,0,0,0.25)' : '#ffffff',
                          color: theme.textPrimary,
                          fontSize: '0.74rem',
                          fontFamily: 'monospace',
                          lineHeight: 1.4,
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    )}

                    {rekberActiveTemplateTab === 'food' && (
                      <textarea
                        rows={5}
                        value={googleSettings.rekber_template_food || ''}
                        onChange={(e) => setGoogleSettings((prev: any) => ({
                          ...prev,
                          rekber_template_food: e.target.value
                        }))}
                        placeholder={REKBER_FACTORY_DEFAULTS.rekber_template_food}
                        className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                        style={{
                          width: '100%',
                          padding: '0.65rem',
                          borderRadius: '0.65rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: isDark ? 'rgba(0,0,0,0.25)' : '#ffffff',
                          color: theme.textPrimary,
                          fontSize: '0.74rem',
                          fontFamily: 'monospace',
                          lineHeight: 1.4,
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    )}

                    {rekberActiveTemplateTab === 'digital' && (
                      <textarea
                        rows={5}
                        value={googleSettings.rekber_template_digital || ''}
                        onChange={(e) => setGoogleSettings((prev: any) => ({
                          ...prev,
                          rekber_template_digital: e.target.value
                        }))}
                        placeholder={REKBER_FACTORY_DEFAULTS.rekber_template_digital}
                        className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                        style={{
                          width: '100%',
                          padding: '0.65rem',
                          borderRadius: '0.65rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: isDark ? 'rgba(0,0,0,0.25)' : '#ffffff',
                          color: theme.textPrimary,
                          fontSize: '0.74rem',
                          fontFamily: 'monospace',
                          lineHeight: 1.4,
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    )}

                    {rekberActiveTemplateTab === 'service' && (
                      <textarea
                        rows={5}
                        value={googleSettings.rekber_template_service || ''}
                        onChange={(e) => setGoogleSettings((prev: any) => ({
                          ...prev,
                          rekber_template_service: e.target.value
                        }))}
                        placeholder={REKBER_FACTORY_DEFAULTS.rekber_template_service}
                        className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                        style={{
                          width: '100%',
                          padding: '0.65rem',
                          borderRadius: '0.65rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: isDark ? 'rgba(0,0,0,0.25)' : '#ffffff',
                          color: theme.textPrimary,
                          fontSize: '0.74rem',
                          fontFamily: 'monospace',
                          lineHeight: 1.4,
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    )}

                    {rekberActiveTemplateTab === 'plant' && (
                      <textarea
                        rows={5}
                        value={googleSettings.rekber_template_plant || ''}
                        onChange={(e) => setGoogleSettings((prev: any) => ({
                          ...prev,
                          rekber_template_plant: e.target.value
                        }))}
                        placeholder={REKBER_FACTORY_DEFAULTS.rekber_template_plant}
                        className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                        style={{
                          width: '100%',
                          padding: '0.65rem',
                          borderRadius: '0.65rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: isDark ? 'rgba(0,0,0,0.25)' : '#ffffff',
                          color: theme.textPrimary,
                          fontSize: '0.74rem',
                          fontFamily: 'monospace',
                          lineHeight: 1.4,
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    )}

                    {rekberActiveTemplateTab === 'fauna' && (
                      <textarea
                        rows={5}
                        value={googleSettings.rekber_template_fauna || ''}
                        onChange={(e) => setGoogleSettings((prev: any) => ({
                          ...prev,
                          rekber_template_fauna: e.target.value
                        }))}
                        placeholder={REKBER_FACTORY_DEFAULTS.rekber_template_fauna}
                        className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                        style={{
                          width: '100%',
                          padding: '0.65rem',
                          borderRadius: '0.65rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: isDark ? 'rgba(0,0,0,0.25)' : '#ffffff',
                          color: theme.textPrimary,
                          fontSize: '0.74rem',
                          fontFamily: 'monospace',
                          lineHeight: 1.4,
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    )}
                  </div>

                  {/* Live Simulation Preview */}
                  <div style={{
                    padding: '0.75rem',
                    borderRadius: '0.75rem',
                    backgroundColor: isDark ? '#064e3b' : '#dcfce7',
                    color: isDark ? '#ecfdf5' : '#14532d',
                    fontSize: '0.72rem',
                    lineHeight: 1.45,
                    whiteSpace: 'pre-wrap',
                    border: `1px solid ${isDark ? 'rgba(16, 185, 129, 0.3)' : 'rgba(16, 185, 129, 0.2)'}`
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

                      return tmpl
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

                {/* Bottom Actions */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '0.5rem', paddingTop: '0.25rem' }}>
                  <button
                    type="button"
                    onClick={handleResetRekberDefaults}
                    disabled={savingSettings}
                    style={{
                      minHeight: '44px',
                      padding: '0.6rem 0.95rem',
                      borderRadius: '0.65rem',
                      border: `1px solid ${isDark ? 'rgba(239, 68, 68, 0.35)' : 'rgba(239, 68, 68, 0.25)'}`,
                      backgroundColor: 'transparent',
                      color: isDark ? '#fca5a5' : '#b91c1c',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: savingSettings ? 'not-allowed' : 'pointer'
                    }}
                  >
                    Reset Default
                  </button>

                  <button
                    type="submit"
                    disabled={savingSettings}
                    style={{
                      minHeight: '44px',
                      padding: '0.6rem 1.25rem',
                      borderRadius: '0.65rem',
                      border: 'none',
                      backgroundColor: '#047857',
                      backgroundImage: 'linear-gradient(135deg, #047857 0%, #065f46 100%)',
                      color: '#ffffff',
                      fontSize: '0.76rem',
                      fontWeight: 800,
                      cursor: savingSettings ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      boxShadow: '0 4px 14px rgba(4, 120, 87, 0.35)'
                    }}
                  >
                    {savingSettings ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                    <span>{savingSettings ? 'Menyimpan...' : 'Simpan Konfigurasi'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* SUB-VIEW 4: PROFIL PERUSAHAAN & KONTAK RESMI PLATFORM */}
          {canManageSystemSettings && masterSubView === 'company' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <button
                  type="button"
                  onClick={() => {
                    setMasterSubView('menu');
                    updatePlatformUrl('master_data', null, null);
                  }}
                  className="btn-portal-secondary"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.45rem 0.75rem',
                    borderRadius: '0.65rem',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    minHeight: '44px'
                  }}
                >
                  <ArrowLeft size={14} />
                  <span>Kembali ke Master</span>
                </button>
              </div>
              <ErrorBoundary sectionName="Profil Perusahaan & Kontak Resmi">
                <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul...</div>}><AdminCompanyProfileConsole
                  token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
                  isDark={isDark}
                  onNotify={(msg, type) => setToastMsg({ text: msg, type: type || 'success' })}
                /></React.Suspense>
              </ErrorBoundary>
            </div>
          )}

          {/* SUB-VIEW 6: MASTER FAQ & PERTANYAAN UMUM */}
          {canManageSystemSettings && masterSubView === 'faq' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <button
                  type="button"
                  onClick={() => {
                    setMasterSubView('menu');
                    updatePlatformUrl('master_data', null, null);
                  }}
                  className="btn-portal-secondary"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.45rem 0.75rem',
                    borderRadius: '0.65rem',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    minHeight: '44px'
                  }}
                >
                  <ArrowLeft size={14} />
                  <span>Kembali ke Master</span>
                </button>
              </div>
              <ErrorBoundary sectionName="Master FAQ Platform">
                <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul...</div>}><AdminFaqMasterConsole
                  token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
                  isDark={isDark}
                  onNotify={(msg, type) => setToastMsg({ text: msg, type: type || 'success' })}
                /></React.Suspense>
              </ErrorBoundary>
            </div>
          )}

          {/* SUB-VIEW 7: BRANDING & LOGO PLATFORM */}
          {(canManageSystemSettings || canAccessMasterData) && masterSubView === 'branding' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <button
                  type="button"
                  onClick={() => {
                    setMasterSubView('menu');
                    updatePlatformUrl('master_data', null, null);
                  }}
                  className="btn-portal-secondary"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.45rem 0.75rem',
                    borderRadius: '0.65rem',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    minHeight: '44px'
                  }}
                >
                  <ArrowLeft size={14} />
                  <span>Kembali ke Master</span>
                </button>
              </div>
              <ErrorBoundary sectionName="Branding & Logo Platform">
                <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul...</div>}><PlatformBrandingConsole
                  token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
                  apiBaseUrl="/api"
                  isDark={isDark}
                  device="mobile"
                  canEdit={canManageSystemSettings}
                  showToast={(_type, msg) => setToastMsg({ text: msg, type: _type === 'error' ? 'error' : 'success' })}
                /></React.Suspense>
              </ErrorBoundary>
            </div>
          )}

          {/* SUB-VIEW 5: MASTER KEBIJAKAN & LEGALITAS PLATFORM */}
          {canManageSystemSettings && masterSubView === 'policies' && (
            <ErrorBoundary sectionName="Manajemen Kebijakan Platform">
              <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul...</div>}><MobilePolicyManager
                token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
                isDark={isDark}
                theme={theme}
                showToast={(msg, type) => setToastMsg({ text: msg, type: type || 'success' })}
              /></React.Suspense>
            </ErrorBoundary>
          )}
        </div>
      )}
    </>
  );
};

export default MobilePlatformMasterDataView;
