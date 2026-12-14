import React from 'react';
import { REKBER_FACTORY_DEFAULTS } from '../utils/platformPortalHelpers';
import { COOKIE_SESSION_MARKER, hasClientSessionMarker } from '../../../shared/auth/cookieSession';
import { AccessDeniedPanel } from '../../../shared/rbac/AccessDeniedPanel';
import { revokePendingBlobUrl, visibleImageUrlValue } from '../../../shared/upload/deferredImageUpload';
import { normalizeQuickWANumber, applyPhoneInputWithCaret, formatPhoneInputText } from '../../../shared/whatsapp/quickStoreWhatsApp';
import { DesktopCustomSelect } from '../components/DesktopCustomSelect';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { SafeImage } from '../components/SafeImage';
import { smartBack } from '../utils/navigation';
import { ArrowLeft, Briefcase, Building2, Check, ChevronLeft, ChevronRight, DollarSign, ExternalLink, FileCode, Filter, Globe, HelpCircle, Image as ImageIcon, Layers, Link as LinkIcon, Loader2, Lock, MessageSquare, Package, PawPrint, PhoneCall, Plus, RefreshCw, RotateCcw, Scale, Search, ShieldCheck, ShoppingBag, Sliders, Sprout, Store, Tag, Trash2, Upload, Utensils, X, Zap } from 'lucide-react';

const AdminCompanyProfileConsole = React.lazy(() => import('../../../shared/company/AdminCompanyProfileConsole').then(m => ({ default: m.AdminCompanyProfileConsole })));
const AdminFaqMasterConsole = React.lazy(() => import('../../../shared/faq/AdminFaqMasterConsole').then(m => ({ default: m.AdminFaqMasterConsole })));
const AdminSafeDomainsManagement = React.lazy(() => import('../components/AdminSafeDomainsManagement').then(m => ({ default: m.AdminSafeDomainsManagement })));
const PlatformBrandingConsole = React.lazy(() => import('../../../shared/branding/PlatformBrandingConsole').then(m => ({ default: m.PlatformBrandingConsole })));
const PlatformPolicyManager = React.lazy(() => import('../components/PlatformPolicyManager').then(m => ({ default: m.PlatformPolicyManager })));

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface PlatformMasterDataViewProps {
  canAccessMasterData: any;
  canManageSupportTemplates: any;
  canManageSystemSettings: any;
  cannedTemplates: any[];
  desktopTemplateCategoryOptions: any;
  fetchCannedTemplates: (...args: any[]) => any;
  googleSettings: any;
  handleDeleteTemplate: (...args: any[]) => any;
  handleOpenCreateTemplate: (...args: any[]) => any;
  handleOpenEditTemplate: (...args: any[]) => any;
  handleResetDefaultTemplates: (...args: any[]) => any;
  handleResetRekberDefaults: (...args: any[]) => any;
  handleSaveRekberSettings: (...args: any[]) => any;
  handleToggleTemplateActive: (...args: any[]) => any;
  handleUploadRekberLogo: (...args: any[]) => any;
  isDark: any;
  isUploadingRekberLogo: any;
  loadingTemplates: any;
  masterSubView: any;
  pendingRekberLogo: any;
  rekberActiveTemplateTab: any;
  rekberLogoInputRef: React.MutableRefObject<any>;
  roleSlug: any;
  savingSettings: any;
  setGoogleSettings: FlexibleSetter;
  setMasterSubView: FlexibleSetter;
  setPendingRekberLogo: FlexibleSetter;
  setRekberActiveTemplateTab: FlexibleSetter;
  setTemplateCategoryFilter: FlexibleSetter;
  setTemplatePage: FlexibleSetter;
  setTemplateSearchQuery: FlexibleSetter;
  setToastMsg: FlexibleSetter;
  templateCategoryFilter: any;
  templateLimit: any;
  templatePage: any;
  templatePagination: any;
  templateSearchQuery: any;
  theme: any;
  themeMode: any;
  token: any;
  updatePlatformUrl: (...args: any[]) => any;
}

export const PlatformMasterDataView: React.FC<PlatformMasterDataViewProps> = ({
  canAccessMasterData,
  canManageSupportTemplates,
  canManageSystemSettings,
  cannedTemplates,
  desktopTemplateCategoryOptions,
  fetchCannedTemplates,
  googleSettings,
  handleDeleteTemplate,
  handleOpenCreateTemplate,
  handleOpenEditTemplate,
  handleResetDefaultTemplates,
  handleResetRekberDefaults,
  handleSaveRekberSettings,
  handleToggleTemplateActive,
  handleUploadRekberLogo,
  isDark,
  isUploadingRekberLogo,
  loadingTemplates,
  masterSubView,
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
}) => {
  return (
    <>
      {<div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {/* 1. MASTER HUB: MENU PILIHAN MASTER PLATFORM */}
          {masterSubView === 'menu' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {/* Grid of Master Cards */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                gap: '0.85rem'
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
                    padding: '1.1rem',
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
                        width: '44px',
                        height: '44px',
                        borderRadius: '0.85rem',
                        backgroundColor: isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.1)',
                        border: `1px solid ${isDark ? 'rgba(16, 185, 129, 0.35)' : 'rgba(16, 185, 129, 0.25)'}`,
                        color: isDark ? '#34d399' : '#047857',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <Globe size={22} />
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary }}>
                            Master Domain Aman
                          </h4>
                        </div>
                        <span style={{ fontSize: '0.72rem', color: isDark ? '#34d399' : '#047857', fontWeight: 700 }}>
                          Whitelist URL & Ekosistem
                        </span>
                      </div>
                    </div>

                    <span style={{
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.55rem',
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
                    margin: '0 0 0.95rem 0',
                    fontSize: '0.76rem',
                    color: theme.textSecondary,
                    lineHeight: 1.45
                  }}>
                    Kelola daftar whitelist URL domain mitra resmi, verifikasi akses keluar bebas hambatan, dan proteksi phishing ekosistem.
                  </p>

                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.7rem',
                    borderTop: `1px solid ${theme.border}`,
                    fontSize: '0.76rem',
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
                    padding: '1.1rem',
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
                        width: '44px',
                        height: '44px',
                        borderRadius: '0.85rem',
                        backgroundColor: isDark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(2, 132, 199, 0.1)',
                        border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(2, 132, 199, 0.25)'}`,
                        color: isDark ? '#38bdf8' : '#0369a1',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <Zap size={22} />
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary }}>
                            Template Pesan Cepat CS
                          </h4>
                        </div>
                        <span style={{ fontSize: '0.72rem', color: isDark ? '#38bdf8' : '#0369a1', fontWeight: 700 }}>
                          Canned Responses & Makro Tiket
                        </span>
                      </div>
                    </div>

                    <span style={{
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.55rem',
                      borderRadius: '999px',
                      backgroundColor: isDark ? 'rgba(56, 189, 248, 0.2)' : 'rgba(2, 132, 199, 0.1)',
                      color: isDark ? '#38bdf8' : '#0369a1',
                      border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(2, 132, 199, 0.2)'}`,
                      whiteSpace: 'nowrap'
                    }}>
                      {cannedTemplates.length} Template
                    </span>
                  </div>

                  <p style={{
                    margin: '0 0 0.95rem 0',
                    fontSize: '0.76rem',
                    color: theme.textSecondary,
                    lineHeight: 1.45
                  }}>
                    Kumpulan template jawaban live chat, makro penanganan masalah, dan standarisasi respon operasional staf CS platform.
                  </p>

                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.7rem',
                    borderTop: `1px solid ${theme.border}`,
                    fontSize: '0.76rem',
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
                    padding: '1.1rem',
                    borderRadius: '1rem',
                    backgroundColor: theme.card,
                    border: `1.5px solid ${isDark ? 'rgba(16, 185, 129, 0.35)' : 'rgba(16, 185, 129, 0.25)'}`,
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
                    e.currentTarget.style.borderColor = isDark ? 'rgba(16, 185, 129, 0.35)' : 'rgba(16, 185, 129, 0.25)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '0.85rem',
                        backgroundColor: isDark ? 'rgba(16, 185, 129, 0.18)' : 'rgba(16, 185, 129, 0.12)',
                        border: `1px solid ${isDark ? 'rgba(16, 185, 129, 0.4)' : 'rgba(16, 185, 129, 0.25)'}`,
                        color: isDark ? '#34d399' : '#047857',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <ShieldCheck size={22} />
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary }}>
                            Mitra Rekber Syariah
                          </h4>
                        </div>
                        <span style={{ fontSize: '0.72rem', color: isDark ? '#34d399' : '#047857', fontWeight: 700 }}>
                          Integrasi Escrow Amanah
                        </span>
                      </div>
                    </div>

                    <span style={{
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.55rem',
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
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: googleSettings.rekber_enabled !== '0' ? (isDark ? '#34d399' : '#047857') : (isDark ? '#fca5a5' : '#b91c1c') }} />
                      {googleSettings.rekber_enabled !== '0' ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>

                  <p style={{
                    margin: '0 0 0.95rem 0',
                    fontSize: '0.76rem',
                    color: theme.textSecondary,
                    lineHeight: 1.45
                  }}>
                    Kelola URL website resmi rekbersyariah.com, nomor WhatsApp resmi admin rekber, dan kustomisasi template pesan WhatsApp transaksi aman.
                  </p>

                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.7rem',
                    borderTop: `1px solid ${theme.border}`,
                    fontSize: '0.76rem',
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

                {/* Master Option 4: Kontak Bantuan & Support Resmi */}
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
                    padding: '1.1rem',
                    borderRadius: '1rem',
                    backgroundColor: theme.card,
                    border: `1.5px solid ${isDark ? 'rgba(59, 130, 246, 0.35)' : 'rgba(37, 99, 235, 0.25)'}`,
                    cursor: 'pointer',
                    transition: 'all 0.18s ease',
                    boxShadow: isDark ? '0 4px 14px rgba(0,0,0,0.2)' : '0 2px 8px rgba(0,0,0,0.03)',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#2563eb';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = isDark ? 'rgba(59, 130, 246, 0.35)' : 'rgba(37, 99, 235, 0.25)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '0.85rem',
                        backgroundColor: isDark ? 'rgba(59, 130, 246, 0.18)' : 'rgba(37, 99, 235, 0.12)',
                        border: `1px solid ${isDark ? 'rgba(59, 130, 246, 0.4)' : 'rgba(37, 99, 235, 0.25)'}`,
                        color: '#2563eb',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <Building2 size={22} />
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary }}>
                            Profil Perusahaan &amp; Kontak
                          </h4>
                        </div>
                        <span style={{ fontSize: '0.72rem', color: isDark ? '#93c5fd' : '#1d4ed8', fontWeight: 700 }}>
                          Identitas PT, Alamat, Telp &amp; Hak Cipta
                        </span>
                      </div>
                    </div>

                    <span style={{
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.55rem',
                      borderRadius: '999px',
                      backgroundColor: isDark ? 'rgba(59, 130, 246, 0.2)' : 'rgba(37, 99, 235, 0.1)',
                      color: isDark ? '#93c5fd' : '#1d4ed8',
                      border: '1px solid rgba(59, 130, 246, 0.3)',
                      whiteSpace: 'nowrap'
                    }}>
                      Identitas Pusat
                    </span>
                  </div>

                  <p style={{
                    margin: '0 0 0.95rem 0',
                    fontSize: '0.76rem',
                    color: theme.textSecondary,
                    lineHeight: 1.45
                  }}>
                    Ubah nama brand, badan hukum perusahaan (PT), alamat kantor, nomor telepon, WhatsApp, email, jam layanan, dan teks hak cipta secara dinamis.
                  </p>

                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.7rem',
                    borderTop: `1px solid ${theme.border}`,
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: isDark ? '#93c5fd' : '#1d4ed8'
                  }}>
                    <span>Kelola Profil &amp; Kontak</span>
                    <div style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '0.5rem',
                      backgroundColor: isDark ? 'rgba(59, 130, 246, 0.15)' : 'rgba(37, 99, 235, 0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <ChevronRight size={15} />
                    </div>
                  </div>
                </div>
                )}

                {/* Master Option 5: Kebijakan & Legalitas Platform */}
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
                    padding: '1.1rem',
                    borderRadius: '1rem',
                    backgroundColor: theme.card,
                    border: `1.5px solid ${isDark ? 'rgba(16, 185, 129, 0.35)' : 'rgba(16, 185, 129, 0.25)'}`,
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
                    e.currentTarget.style.borderColor = isDark ? 'rgba(16, 185, 129, 0.35)' : 'rgba(16, 185, 129, 0.25)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '0.85rem',
                        backgroundColor: isDark ? 'rgba(16, 185, 129, 0.18)' : 'rgba(16, 185, 129, 0.12)',
                        border: `1px solid ${isDark ? 'rgba(16, 185, 129, 0.4)' : 'rgba(16, 185, 129, 0.25)'}`,
                        color: isDark ? '#34d399' : '#047857',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <Scale size={22} />
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary }}>
                            Kebijakan &amp; Legalitas Platform
                          </h4>
                        </div>
                        <span style={{ fontSize: '0.72rem', color: isDark ? '#34d399' : '#047857', fontWeight: 700 }}>
                          7 Pilar Regulasi &amp; Kontrol Versi
                        </span>
                      </div>
                    </div>

                    <span style={{
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.55rem',
                      borderRadius: '999px',
                      backgroundColor: isDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(16, 185, 129, 0.1)',
                      color: isDark ? '#34d399' : '#047857',
                      border: '1px solid rgba(16, 185, 129, 0.3)',
                      whiteSpace: 'nowrap'
                    }}>
                      7 Dokumen Aktif
                    </span>
                  </div>

                  <p style={{
                    margin: '0 0 0.95rem 0',
                    fontSize: '0.76rem',
                    color: theme.textSecondary,
                    lineHeight: 1.45
                  }}>
                    Kelola Syarat Layanan, Komoditas Terlarang, Privasi &amp; Telemetri B2B (UU PDP), Moderasi 4 Tingkat, Transaksi Rekber, dan Langganan Merchant.
                  </p>

                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.7rem',
                    borderTop: `1px solid ${theme.border}`,
                    fontSize: '0.76rem',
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

                {/* Master Option 6: Master FAQ & Pertanyaan Umum */}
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
                    padding: '1.1rem',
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '0.85rem',
                        backgroundColor: isDark ? 'rgba(245, 158, 11, 0.18)' : 'rgba(245, 158, 11, 0.12)',
                        border: `1px solid ${isDark ? 'rgba(245, 158, 11, 0.4)' : 'rgba(245, 158, 11, 0.25)'}`,
                        color: isDark ? '#fbbf24' : '#92400e',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <HelpCircle size={22} />
                      </div>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary }}>
                          Master FAQ &amp; Tanya Jawab
                        </h4>
                        <span style={{ fontSize: '0.72rem', color: isDark ? '#fbbf24' : '#92400e', fontWeight: 700 }}>
                          Konten FAQ Landing Page Dinamis
                        </span>
                      </div>
                    </div>
                  </div>
                  <p style={{ margin: '0 0 0.95rem 0', fontSize: '0.76rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                    Tambah, edit, urutkan, dan aktif/nonaktifkan daftar pertanyaan yang sering diajukan di Landing Page dengan dukungan placeholder dinamis.
                  </p>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.7rem',
                    borderTop: `1px solid ${theme.border}`,
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: isDark ? '#fbbf24' : '#92400e'
                  }}>
                    <span>Kelola Master FAQ</span>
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

                {/* Master Option 7: Branding & Logo Platform */}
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
                    padding: '1.1rem',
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '0.85rem',
                        backgroundColor: isDark ? 'rgba(14, 165, 233, 0.18)' : 'rgba(14, 165, 233, 0.12)',
                        border: `1px solid ${isDark ? 'rgba(14, 165, 233, 0.4)' : 'rgba(14, 165, 233, 0.25)'}`,
                        color: isDark ? '#38bdf8' : '#0369a1',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <ImageIcon size={22} />
                      </div>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary }}>
                          Branding &amp; Logo Platform
                        </h4>
                        <span style={{ fontSize: '0.72rem', color: isDark ? '#38bdf8' : '#0369a1', fontWeight: 700 }}>
                          Logo Header, Favicon &amp; Email
                        </span>
                      </div>
                    </div>
                  </div>
                  <p style={{ margin: '0 0 0.95rem 0', fontSize: '0.76rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                    Kelola logo mode terang dan gelap, favicon tab browser, serta aset identitas visual untuk header halaman dan email sistem.
                  </p>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.7rem',
                    borderTop: `1px solid ${theme.border}`,
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: isDark ? '#38bdf8' : '#0369a1'
                  }}>
                    <span>Kelola Branding &amp; Logo</span>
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
              </div>

              {/* Extensibility & Scalability Information Card */}
              <div style={{
                padding: '0.85rem 1rem',
                borderRadius: '0.85rem',
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.02)',
                border: `1px dashed ${theme.border}`,
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem'
              }}>
                <Layers size={18} style={{ color: theme.textMuted, flexShrink: 0 }} />
                <div style={{ fontSize: '0.72rem', color: theme.textSecondary, lineHeight: 1.4 }}>
                  <span style={{ fontWeight: 700, color: theme.textPrimary }}>Arsitektur Master Modular: </span>
                  Data master baru seperti Master Kategori, Alasan Laporan, dan Pengaturan Sistem dapat ditambahkan langsung ke menu ini tanpa merombak navigasi tab.
                </div>
              </div>
            </div>
          )}

          {!canManageSystemSettings && masterSubView !== 'menu' && masterSubView !== 'templates' && masterSubView !== 'branding' && (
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

          {/* SUB-VIEW 1: MASTER DOMAIN AMAN (WHITELIST) */}
          {canManageSystemSettings && masterSubView === 'domains' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
              {/* Header Box with Back Button */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.85rem 1.1rem',
                borderRadius: '1rem',
                backgroundColor: theme.surface,
                border: `1px solid ${theme.border}`,
                boxShadow: theme.cardShadow,
                flexWrap: 'wrap',
                gap: '0.75rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setMasterSubView('menu');
                      updatePlatformUrl('master_data', null, null);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.45rem 0.75rem',
                      borderRadius: '0.75rem',
                      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.05)',
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      cursor: 'pointer',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      transition: 'all 0.15s ease'
                    }}
                    title="Kembali ke Master Data"
                  >
                    <ArrowLeft size={16} />
                    <span>Kembali</span>
                  </button>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <Globe size={18} color="#0284c7" />
                      <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: theme.textPrimary }}>
                        Master Domain Aman (Whitelist)
                      </h4>
                    </div>
                    <span style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                      Konfigurasi domain resmi &amp; mitra yang dibuka instan tanpa peringatan perantara
                    </span>
                  </div>
                </div>
              </div>

              <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AdminSafeDomainsManagement
                token={token}
                themeMode={themeMode}
                hideHeaderTitle={true}
                onClose={() => {
                  setMasterSubView('menu');
                  updatePlatformUrl('master_data', null, null);
                }}
              />
</React.Suspense>
            </div>
          )}

          {/* SUB-VIEW 2: MASTER CANNED RESPONSES (TEMPLATES) */}
          {canManageSupportTemplates && masterSubView === 'templates' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {/* Header Box with Back Button & Actions */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.85rem 1.1rem',
                borderRadius: '1rem',
                backgroundColor: theme.surface,
                border: `1px solid ${theme.border}`,
                boxShadow: theme.cardShadow,
                flexWrap: 'wrap',
                gap: '0.75rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setMasterSubView('menu');
                      updatePlatformUrl('master_data', null, null);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.45rem 0.75rem',
                      borderRadius: '0.75rem',
                      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.05)',
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      cursor: 'pointer',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      transition: 'all 0.15s ease'
                    }}
                    title="Kembali ke Master Data"
                  >
                    <ArrowLeft size={16} />
                    <span>Kembali</span>
                  </button>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <Zap size={18} color="#f59e0b" />
                      <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: theme.textPrimary }}>
                        Template Pesan Cepat CS
                      </h4>
                    </div>
                    <span style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                      Katalog respon cepat helpdesk &amp; standarisasi komunikasi operasional
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={handleResetDefaultTemplates}
                    style={{
                      padding: '0.45rem 0.8rem',
                      borderRadius: '0.75rem',
                      border: `1px solid ${isDark ? 'rgba(239, 68, 68, 0.35)' : 'rgba(239, 68, 68, 0.25)'}`,
                      backgroundColor: isDark ? 'rgba(239, 68, 68, 0.12)' : 'rgba(239, 68, 68, 0.08)',
                      color: isDark ? '#fca5a5' : '#b91c1c',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      transition: 'all 0.15s ease'
                    }}
                    title="Pulihkan template bawaan standar"
                  >
                    <RotateCcw size={14} />
                    <span>Reset Default</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenCreateTemplate}
                    style={{
                      padding: '0.45rem 0.9rem',
                      borderRadius: '0.75rem',
                      backgroundColor: '#0369a1',
                      border: 'none',
                      color: '#ffffff',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      boxShadow: isDark ? '0 4px 14px rgba(56, 189, 248, 0.25)' : '0 4px 14px rgba(2, 132, 199, 0.2)',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <Plus size={15} />
                    <span>Tambah Template</span>
                  </button>
                </div>
              </div>

              {/* Search Bar & Category Filter Select */}
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', flex: 1, minWidth: '240px', display: 'flex', alignItems: 'center' }}>
                  <Search size={15} style={{ position: 'absolute', left: '0.9rem', color: isDark ? '#94a3b8' : '#64748b', pointerEvents: 'none' }} />
                  <input
                    type="text"
                    className={`search-input ${isDark ? 'dark-input' : 'light-input'}`}
                    value={templateSearchQuery}
                    onChange={(e) => setTemplateSearchQuery(e.target.value)}
                    placeholder="Cari judul, shortcut (/salam), atau isi..."
                    style={{
                      width: '100%',
                      padding: '0.65rem 2.2rem 0.65rem 2.5rem',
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
                      style={{
                        position: 'absolute',
                        right: '0.75rem',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        color: isDark ? '#94a3b8' : '#475569',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '0.2rem'
                      }}
                      aria-label="Bersihkan pencarian template"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                <div style={{ minWidth: '200px', flexShrink: 0 }}>
                  <DesktopCustomSelect
                    value={templateCategoryFilter}
                    onChange={(val) => {
                      setTemplateCategoryFilter(val);
                      setTemplatePage(1);
                    }}
                    options={desktopTemplateCategoryOptions}
                    icon={<Filter size={14} />}
                    placeholder="Pilih Kategori"
                  />
                </div>
              </div>

              {/* Template Cards List */}
              {loadingTemplates ? (
                <div style={{ padding: '3rem', textAlign: 'center', color: theme.textSecondary }}>
                  <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 0.5rem', display: 'block', color: isDark ? '#38bdf8' : '#0369a1' }} />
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
                      padding: '0.45rem 0.9rem',
                      borderRadius: '0.5rem',
                      backgroundColor: '#0369a1',
                      border: 'none',
                      color: '#fff',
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
                  {cannedTemplates.map(tmpl => {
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
                                    backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(2, 132, 199, 0.1)',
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
                                  color: tmpl.is_active !== false ? (isDark ? '#34d399' : '#047857') : theme.textMuted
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
                                style={{
                                  padding: '0.35rem',
                                  borderRadius: '0.4rem',
                                  backgroundColor: theme.cardAlt,
                                  border: `1px solid ${theme.border}`,
                                  color: tmpl.is_active !== false ? (isDark ? '#34d399' : '#047857') : theme.textMuted,
                                  cursor: 'pointer'
                                }}
                                title={tmpl.is_active !== false ? 'Nonaktifkan' : 'Aktifkan'}
                              >
                                {tmpl.is_active !== false ? <Check size={12} /> : <X size={12} />}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEditTemplate(tmpl)}
                                style={{
                                  padding: '0.35rem',
                                  borderRadius: '0.4rem',
                                  backgroundColor: theme.cardAlt,
                                  border: `1px solid ${theme.border}`,
                                  color: isDark ? '#38bdf8' : '#0369a1',
                                  cursor: 'pointer'
                                }}
                                title="Edit Template"
                              >
                                <Sliders size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTemplate(tmpl.id, tmpl.title)}
                                style={{
                                  padding: '0.35rem',
                                  borderRadius: '0.4rem',
                                  backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                  border: '1px solid rgba(239, 68, 68, 0.25)',
                                  color: isDark ? '#fca5a5' : '#b91c1c',
                                  cursor: 'pointer'
                                }}
                                title="Hapus Template"
                              >
                                <Trash2 size={12} />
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
                        setTemplatePage(p => Math.max(1, p - 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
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
                      padding: '0.45rem 0.75rem',
                      borderRadius: '0.65rem',
                      backgroundColor: isDark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(2, 132, 199, 0.1)',
                      border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(2, 132, 199, 0.25)'}`,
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
                        setTemplatePage(p => Math.min(templatePagination.total_pages, p + 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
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
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Top Sub-Header & Navigation */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.85rem 1.1rem',
                borderRadius: '1rem',
                backgroundColor: theme.surface,
                border: `1px solid ${theme.border}`,
                boxShadow: theme.cardShadow,
                flexWrap: 'wrap',
                gap: '0.75rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setMasterSubView('menu');
                      updatePlatformUrl('master_data', null, null);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.45rem 0.75rem',
                      borderRadius: '0.75rem',
                      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.05)',
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      cursor: 'pointer',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      transition: 'all 0.15s ease'
                    }}
                    title="Kembali ke Master Data"
                  >
                    <ArrowLeft size={16} />
                    <span>Kembali</span>
                  </button>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <ShieldCheck size={18} color="#10b981" />
                      <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: theme.textPrimary }}>
                        Konfigurasi Mitra Rekber Syariah
                      </h4>
                    </div>
                    <span style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                      Integrasi Eksklusif Escrow Amanah (rekbersyariah.com) • Khusus Pengelola Platform
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={handleResetRekberDefaults}
                    disabled={savingSettings}
                    style={{
                      padding: '0.55rem 0.95rem',
                      borderRadius: '0.75rem',
                      border: `1px solid ${isDark ? 'rgba(239, 68, 68, 0.35)' : 'rgba(239, 68, 68, 0.25)'}`,
                      backgroundColor: isDark ? 'rgba(239, 68, 68, 0.12)' : 'rgba(239, 68, 68, 0.08)',
                      color: isDark ? '#fca5a5' : '#b91c1c',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: savingSettings ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <RotateCcw size={14} />
                    <span>Reset Default</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSaveRekberSettings()}
                    disabled={savingSettings}
                    style={{
                      padding: '0.55rem 1.15rem',
                      borderRadius: '0.75rem',
                      border: 'none',
                      backgroundColor: '#047857',
                      backgroundImage: 'linear-gradient(135deg, #047857 0%, #065f46 100%)',
                      color: '#ffffff',
                      fontSize: '0.76rem',
                      fontWeight: 800,
                      cursor: savingSettings ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {savingSettings ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                    <span>{savingSettings ? 'Menyimpan...' : 'Simpan Konfigurasi'}</span>
                  </button>
                </div>
              </div>

              {/* Security Advisory Callout */}
              <div style={{
                padding: '0.9rem 1.1rem',
                borderRadius: '0.95rem',
                backgroundColor: isDark ? 'rgba(16, 185, 129, 0.08)' : 'rgba(16, 185, 129, 0.06)',
                border: '1px solid rgba(16, 185, 129, 0.25)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.75rem'
              }}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '0.65rem',
                  backgroundColor: 'rgba(16, 185, 129, 0.15)',
                  color: isDark ? '#34d399' : '#047857',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <Lock size={16} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <strong style={{ fontSize: '0.8rem', color: isDark ? '#34d399' : '#047857' }}>
                    Perlindungan Keamanan Otoritas Terpusat Platform
                  </strong>
                  <p style={{ margin: 0, fontSize: '0.74rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                    Platform Catavor bermitra resmi secara eksklusif dengan <strong>rekbersyariah.com</strong>. Layanan Rekber Syariah aktif untuk 6 tipe katalog: <strong>Barang Fisik, Menu Kuliner, Item Digital, Jasa & Layanan, Tanaman, dan Hewan</strong>. Tipe <strong>Properti</strong> secara otomatis dikecualikan karena proses transaksi properti bertransaksi melalui jalur legal Notaris / PPAT / AJB langsung. Konfigurasi ini dikontrol terpusat oleh Admin Platform untuk menjamin keamanan dana pembeli.
                  </p>
                </div>
              </div>

              {/* Main Configuration Grid */}
              <form onSubmit={handleSaveRekberSettings} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {/* 1. MASTER TOGGLE & CREDENTIALS CARD */}
                <div style={{
                  padding: '1.25rem',
                  borderRadius: '1rem',
                  backgroundColor: theme.surface,
                  border: `1px solid ${theme.border}`,
                  boxShadow: theme.cardShadow,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1.1rem'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.85rem', borderBottom: `1px solid ${theme.border}`, flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: theme.textPrimary }}>
                        Status Master Layanan Rekber
                      </h4>
                      <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.73rem', color: theme.textSecondary }}>
                        Kontrol global apakah transaksi Rekber Syariah diizinkan di seluruh platform
                      </p>
                    </div>

                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', cursor: 'pointer' }}>
                      <span style={{
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        padding: '0.2rem 0.6rem',
                        borderRadius: '999px',
                        backgroundColor: googleSettings.rekber_enabled !== '0'
                          ? (isDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(16, 185, 129, 0.12)')
                          : (isDark ? 'rgba(239, 68, 68, 0.2)' : 'rgba(239, 68, 68, 0.12)'),
                        color: googleSettings.rekber_enabled !== '0' ? (isDark ? '#34d399' : '#047857') : (isDark ? '#fca5a5' : '#b91c1c'),
                        border: `1px solid ${googleSettings.rekber_enabled !== '0' ? 'rgba(16, 185, 129, 0.35)' : 'rgba(239, 68, 68, 0.35)'}`
                      }}>
                        {googleSettings.rekber_enabled !== '0' ? 'Aktif Global' : 'Nonaktif Global'}
                      </span>
                      <input
                        type="checkbox"
                        checked={googleSettings.rekber_enabled !== '0'}
                        onChange={(e) => setGoogleSettings(prev => ({
                          ...prev,
                          rekber_enabled: e.target.checked ? '1' : '0'
                        }))}
                        style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#10b981' }}
                      />
                    </label>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
                    {/* Partner Name */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      <label style={{ fontSize: '0.76rem', fontWeight: 700, color: theme.textPrimary }}>
                        Nama Layanan Mitra
                      </label>
                      <input
                        type="text"
                        value={googleSettings.rekber_partner_name || 'Rekber Syariah'}
                        onChange={(e) => setGoogleSettings(prev => ({
                          ...prev,
                          rekber_partner_name: e.target.value
                        }))}
                        placeholder="Contoh: Rekber Syariah"
                        className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                        style={{
                          width: '100%',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.65rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : '#ffffff',
                          color: theme.textPrimary,
                          fontSize: '0.8rem',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                      <span style={{ fontSize: '0.68rem', color: theme.textMuted }}>
                        Nama resmi yang ditampilkan pada tombol dan edukasi modal katalog.
                      </span>
                    </div>

                    {/* Official Website URL */}
                    {(() => {
                      const effectiveRekberUrl = (googleSettings.rekber_website_url || '').trim() || 'https://rekbersyariah.com';
                      const safeTestRekberHref = /^https?:\/\//i.test(effectiveRekberUrl) ? effectiveRekberUrl : `https://${effectiveRekberUrl}`;
                      return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <label style={{ fontSize: '0.76rem', fontWeight: 700, color: theme.textPrimary }}>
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
                            fontSize: '0.68rem',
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
                        onChange={(e) => setGoogleSettings(prev => ({
                          ...prev,
                          rekber_website_url: e.target.value
                        }))}
                        placeholder="https://rekbersyariah.com"
                        className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                        style={{
                          width: '100%',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.65rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : '#ffffff',
                          color: theme.textPrimary,
                          fontSize: '0.8rem',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                      <span style={{ fontSize: '0.68rem', color: theme.textMuted }}>
                        Default: https://rekbersyariah.com. Digunakan untuk tautan pendaftaran transaksi.
                      </span>
                    </div>
                      );
                    })()}

                    {/* Official Admin WhatsApp Number */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      <label style={{ fontSize: '0.76rem', fontWeight: 700, color: theme.textPrimary }}>
                        Nomor WhatsApp Resmi Admin Rekber Syariah
                      </label>
                      <input
                        type="tel"
                        inputMode="tel"
                        value={formatPhoneInputText(googleSettings.rekber_wa_number || '')}
                        onChange={(e) => {
                          applyPhoneInputWithCaret(e.currentTarget, e.target.value, (formatted) =>
                            setGoogleSettings(prev => ({
                              ...prev,
                              rekber_wa_number: formatted.replace(/[^0-9]/g, '')
                            }))
                          );
                        }}
                        placeholder="Contoh: 62 811 2202 27 (Default resmi rekbersyariah.com)"
                        className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                        style={{
                          width: '100%',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.65rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : '#ffffff',
                          color: theme.textPrimary,
                          fontSize: '0.8rem',
                          fontVariantNumeric: 'tabular-nums',
                          letterSpacing: '0.02em',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                      <span style={{ fontSize: '0.68rem', color: theme.textMuted }}>
                        Format internasional diawali 62 (contoh: 62 812 3456 7890). Spasi tampil otomatis untuk memudahkan verifikasi.
                      </span>
                    </div>

                    {/* Partner Logo / Icon */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', gridColumn: '1 / -1' }}>
                      <label style={{ fontSize: '0.76rem', fontWeight: 700, color: theme.textPrimary, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <ImageIcon size={14} style={{ color: isDark ? '#34d399' : '#047857' }} />
                        <span>Logo / Ikon Resmi Partner Rekber</span>
                      </label>

                      <div style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        gap: '1rem',
                        padding: '0.85rem',
                        borderRadius: '0.75rem',
                        backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : '#f8fafc',
                        border: `1px dashed ${theme.border}`
                      }}>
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
                            alt="Logo Partner Rekber"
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

                        {/* Controls & Inputs */}
                        <div style={{ flex: 1, minWidth: '220px', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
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
                            <button
                              type="button"
                              onClick={() => rekberLogoInputRef.current?.click()}
                              disabled={isUploadingRekberLogo}
                              className="btn-portal-secondary"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.4rem',
                                padding: '0.45rem 0.85rem',
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                borderRadius: '0.5rem',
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
                                  <span>Unggah File Logo</span>
                                </>
                              )}
                            </button>

                            {googleSettings.rekber_logo_url && (
                              <button
                                type="button"
                                onClick={() => {
                                  revokePendingBlobUrl(pendingRekberLogo?.previewUrl);
                                  setPendingRekberLogo(null);
                                  setGoogleSettings(prev => ({ ...prev, rekber_logo_url: '' }));
                                }}
                                className="btn-portal-secondary"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem',
                                  padding: '0.45rem 0.75rem',
                                  fontSize: '0.74rem',
                                  color: isDark ? '#fca5a5' : '#b91c1c',
                                  borderRadius: '0.5rem',
                                  border: '1px solid rgba(239, 68, 68, 0.3)'
                                }}
                              >
                                <Trash2 size={13} />
                                <span>Hapus Logo</span>
                              </button>
                            )}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <input
                              type="text"
                              value={visibleImageUrlValue(googleSettings.rekber_logo_url)}
                              onChange={(e) => {
                                revokePendingBlobUrl(pendingRekberLogo?.previewUrl);
                                setPendingRekberLogo(null);
                                setGoogleSettings(prev => ({ ...prev, rekber_logo_url: e.target.value }));
                              }}
                              placeholder="Atau tempel URL gambar logo (https://...)"
                              className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                              style={{
                                flex: 1,
                                padding: '0.45rem 0.75rem',
                                borderRadius: '0.5rem',
                                border: `1px solid ${theme.border}`,
                                backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : '#ffffff',
                                color: theme.textPrimary,
                                fontSize: '0.75rem',
                                outline: 'none'
                              }}
                            />
                          </div>

                          <span style={{ fontSize: '0.67rem', color: theme.textMuted }}>
                            Format PNG transparan, WebP, SVG, atau JPG disarankan. Logo ini tampil elegan di Landing Page platform (section Transaksi Aman) dan modal panduan rekber.
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. DYNAMIC MESSAGE TEMPLATES CARD */}
                <div style={{
                  padding: '1.25rem',
                  borderRadius: '1rem',
                  backgroundColor: theme.surface,
                  border: `1px solid ${theme.border}`,
                  boxShadow: theme.cardShadow,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1rem'
                }}>
                  <div>
                    <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: theme.textPrimary }}>
                      Format Template Pesan WhatsApp Transaksi
                    </h4>
                    <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.73rem', color: theme.textSecondary }}>
                      Template teks pesan yang otomatis terisi saat pembeli menekan tombol transaksi via Rekber Syariah
                    </p>
                  </div>

                  {/* Variables Reference Pillbox */}
                  <div style={{
                    padding: '0.75rem 0.95rem',
                    borderRadius: '0.75rem',
                    backgroundColor: isDark ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.02)',
                    border: `1px dashed ${theme.border}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.45rem'
                  }}>
                    <span style={{ fontSize: '0.7rem', fontWeight: 700, color: theme.textPrimary, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                      <Tag size={13} style={{ color: isDark ? '#38bdf8' : '#0369a1' }} />
                      <span>Variabel Dinamis yang Didukung:</span>
                    </span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                      {[
                        { code: '{item_name}', desc: 'Nama Item/Barang/Jasa', icon: <ShoppingBag size={11} /> },
                        { code: '{item_price}', desc: 'Harga / Tarif / Biaya', icon: <DollarSign size={11} /> },
                        { code: '{item_type_label}', desc: 'Tipe Katalog', icon: <Layers size={11} /> },
                        { code: '{store_title}', desc: 'Nama Merchant / Usaha', icon: <Store size={11} /> },
                        { code: '{rekber_website_url}', desc: 'URL Website Rekber', icon: <Globe size={11} /> },
                        { code: '{rekber_website_domain}', desc: 'Domain Rekber', icon: <LinkIcon size={11} /> },
                        { code: '{rekber_wa_number}', desc: 'No. WA Admin Rekber', icon: <PhoneCall size={11} /> },
                                                { code: '{rekber_wa_section}', desc: 'Klausul Kontak Admin', icon: <ShieldCheck size={11} /> },
                      ].map((item, idx) => (
                        <span
                          key={idx}
                          style={{
                            fontSize: '0.67rem',
                            fontWeight: 600,
                            padding: '0.2rem 0.5rem',
                            borderRadius: '0.45rem',
                            backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(2, 132, 199, 0.08)',
                            color: isDark ? '#38bdf8' : '#0369a1',
                            border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(2, 132, 199, 0.2)'}`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem'
                          }}
                        >
                          <span style={{ opacity: 0.85, display: 'flex', alignItems: 'center' }}>{item.icon}</span>
                          <code>{item.code}</code> : {item.desc}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Template Tabs: 6 Allowed Catalog Types */}
                  <div style={{ display: 'flex', gap: '0.45rem', borderBottom: `1px solid ${theme.border}`, paddingBottom: '0.5rem', overflowX: 'auto' }}>
                    {[
                      { key: 'physical', label: 'Barang Fisik', icon: <Package size={14} /> },
                      { key: 'food', label: 'Menu Kuliner', icon: <Utensils size={14} /> },
                      { key: 'digital', label: 'Item Digital', icon: <FileCode size={14} /> },
                      { key: 'service', label: 'Jasa & Layanan', icon: <Briefcase size={14} /> },
                      { key: 'plant', label: 'Tanaman', icon: <Sprout size={14} /> },
                      { key: 'fauna', label: 'Hewan', icon: <PawPrint size={14} /> },
                    ].map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setRekberActiveTemplateTab(tab.key as any)}
                        style={{
                          padding: '0.45rem 0.85rem',
                          borderRadius: '0.55rem',
                          border: 'none',
                          backgroundColor: rekberActiveTemplateTab === tab.key
                            ? (isDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(16, 185, 129, 0.12)')
                            : 'transparent',
                          color: rekberActiveTemplateTab === tab.key ? (isDark ? '#34d399' : '#047857') : theme.textSecondary,
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          whiteSpace: 'nowrap',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem'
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
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <label style={{ fontSize: '0.74rem', fontWeight: 700, color: theme.textPrimary, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            <Package size={13} style={{ color: isDark ? '#34d399' : '#047857' }} />
                            <span>Template Pemesanan Barang Fisik:</span>
                          </label>
                          <span style={{ fontSize: '0.67rem', color: theme.textMuted }}>
                            Dapat dihapus & disesuaikan langsung
                          </span>
                        </div>
                        <textarea
                          rows={6}
                          value={googleSettings.rekber_template_physical || googleSettings.rekber_template_general || ''}
                          onChange={(e) => setGoogleSettings(prev => ({
                            ...prev,
                            rekber_template_physical: e.target.value,
                            rekber_template_general: e.target.value,
                          }))}
                          placeholder={REKBER_FACTORY_DEFAULTS.rekber_template_physical}
                          className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                          style={{
                            width: '100%',
                            padding: '0.75rem',
                            borderRadius: '0.75rem',
                            border: `1px solid ${theme.border}`,
                            backgroundColor: isDark ? 'rgba(0,0,0,0.25)' : '#ffffff',
                            color: theme.textPrimary,
                            fontSize: '0.78rem',
                            fontFamily: 'monospace',
                            lineHeight: 1.45,
                            outline: 'none',
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>
                    )}

                    {rekberActiveTemplateTab === 'food' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <label style={{ fontSize: '0.74rem', fontWeight: 700, color: theme.textPrimary, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            <Utensils size={13} style={{ color: isDark ? '#34d399' : '#047857' }} />
                            <span>Template Pemesanan Menu Kuliner / F&B:</span>
                          </label>
                          <span style={{ fontSize: '0.67rem', color: theme.textMuted }}>
                            Dapat dihapus & disesuaikan langsung
                          </span>
                        </div>
                        <textarea
                          rows={6}
                          value={googleSettings.rekber_template_food || ''}
                          onChange={(e) => setGoogleSettings(prev => ({
                            ...prev,
                            rekber_template_food: e.target.value
                          }))}
                          placeholder={REKBER_FACTORY_DEFAULTS.rekber_template_food}
                          className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                          style={{
                            width: '100%',
                            padding: '0.75rem',
                            borderRadius: '0.75rem',
                            border: `1px solid ${theme.border}`,
                            backgroundColor: isDark ? 'rgba(0,0,0,0.25)' : '#ffffff',
                            color: theme.textPrimary,
                            fontSize: '0.78rem',
                            fontFamily: 'monospace',
                            lineHeight: 1.45,
                            outline: 'none',
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>
                    )}

                    {rekberActiveTemplateTab === 'digital' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <label style={{ fontSize: '0.74rem', fontWeight: 700, color: theme.textPrimary, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            <FileCode size={13} style={{ color: isDark ? '#34d399' : '#047857' }} />
                            <span>Template Pemesanan Item Digital & Lisensi:</span>
                          </label>
                          <span style={{ fontSize: '0.67rem', color: theme.textMuted }}>
                            Dapat dihapus & disesuaikan langsung
                          </span>
                        </div>
                        <textarea
                          rows={6}
                          value={googleSettings.rekber_template_digital || ''}
                          onChange={(e) => setGoogleSettings(prev => ({
                            ...prev,
                            rekber_template_digital: e.target.value
                          }))}
                          placeholder={REKBER_FACTORY_DEFAULTS.rekber_template_digital}
                          className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                          style={{
                            width: '100%',
                            padding: '0.75rem',
                            borderRadius: '0.75rem',
                            border: `1px solid ${theme.border}`,
                            backgroundColor: isDark ? 'rgba(0,0,0,0.25)' : '#ffffff',
                            color: theme.textPrimary,
                            fontSize: '0.78rem',
                            fontFamily: 'monospace',
                            lineHeight: 1.45,
                            outline: 'none',
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>
                    )}

                    {rekberActiveTemplateTab === 'service' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <label style={{ fontSize: '0.74rem', fontWeight: 700, color: theme.textPrimary, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            <Briefcase size={13} style={{ color: isDark ? '#34d399' : '#047857' }} />
                            <span>Template Pemesanan Jasa & Layanan (Escrow Pengerjaan):</span>
                          </label>
                          <span style={{ fontSize: '0.67rem', color: theme.textMuted }}>
                            Dapat dihapus & disesuaikan langsung
                          </span>
                        </div>
                        <textarea
                          rows={6}
                          value={googleSettings.rekber_template_service || ''}
                          onChange={(e) => setGoogleSettings(prev => ({
                            ...prev,
                            rekber_template_service: e.target.value
                          }))}
                          placeholder={REKBER_FACTORY_DEFAULTS.rekber_template_service}
                          className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                          style={{
                            width: '100%',
                            padding: '0.75rem',
                            borderRadius: '0.75rem',
                            border: `1px solid ${theme.border}`,
                            backgroundColor: isDark ? 'rgba(0,0,0,0.25)' : '#ffffff',
                            color: theme.textPrimary,
                            fontSize: '0.78rem',
                            fontFamily: 'monospace',
                            lineHeight: 1.45,
                            outline: 'none',
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>
                    )}

                    {rekberActiveTemplateTab === 'plant' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <label style={{ fontSize: '0.74rem', fontWeight: 700, color: theme.textPrimary, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            <Sprout size={13} style={{ color: isDark ? '#34d399' : '#047857' }} />
                            <span>Template Pemesanan Tanaman Hias & Bibit:</span>
                          </label>
                          <span style={{ fontSize: '0.67rem', color: theme.textMuted }}>
                            Dapat dihapus & disesuaikan langsung
                          </span>
                        </div>
                        <textarea
                          rows={6}
                          value={googleSettings.rekber_template_plant || ''}
                          onChange={(e) => setGoogleSettings(prev => ({
                            ...prev,
                            rekber_template_plant: e.target.value
                          }))}
                          placeholder={REKBER_FACTORY_DEFAULTS.rekber_template_plant}
                          className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                          style={{
                            width: '100%',
                            padding: '0.75rem',
                            borderRadius: '0.75rem',
                            border: `1px solid ${theme.border}`,
                            backgroundColor: isDark ? 'rgba(0,0,0,0.25)' : '#ffffff',
                            color: theme.textPrimary,
                            fontSize: '0.78rem',
                            fontFamily: 'monospace',
                            lineHeight: 1.45,
                            outline: 'none',
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>
                    )}

                    {rekberActiveTemplateTab === 'fauna' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <label style={{ fontSize: '0.74rem', fontWeight: 700, color: theme.textPrimary, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            <PawPrint size={13} style={{ color: isDark ? '#34d399' : '#047857' }} />
                            <span>Template Transaksi Hewan (Garansi Hidup):</span>
                          </label>
                          <span style={{ fontSize: '0.67rem', color: theme.textMuted }}>
                            Dapat dihapus & disesuaikan langsung
                          </span>
                        </div>
                        <textarea
                          rows={6}
                          value={googleSettings.rekber_template_fauna || ''}
                          onChange={(e) => setGoogleSettings(prev => ({
                            ...prev,
                            rekber_template_fauna: e.target.value
                          }))}
                          placeholder={REKBER_FACTORY_DEFAULTS.rekber_template_fauna}
                          className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                          style={{
                            width: '100%',
                            padding: '0.75rem',
                            borderRadius: '0.75rem',
                            border: `1px solid ${theme.border}`,
                            backgroundColor: isDark ? 'rgba(0,0,0,0.25)' : '#ffffff',
                            color: theme.textPrimary,
                            fontSize: '0.78rem',
                            fontFamily: 'monospace',
                            lineHeight: 1.45,
                            outline: 'none',
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>
                    )}
                  </div>

                  {/* 3. LIVE SIMULATION PREVIEW BUBBLE */}
                  <div style={{
                    marginTop: '0.25rem',
                    padding: '0.95rem 1.1rem',
                    borderRadius: '0.85rem',
                    backgroundColor: isDark ? '#0b1322' : '#f8fafc',
                    border: `1px solid ${isDark ? 'rgba(16, 185, 129, 0.3)' : 'rgba(16, 185, 129, 0.2)'}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.5rem'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '0.72rem', fontWeight: 800, color: isDark ? '#34d399' : '#047857', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <MessageSquare size={13} /> Pratinjau Teks WhatsApp Pembeli ({(() => {
                          switch (rekberActiveTemplateTab) {
                            case 'physical': return 'Barang Fisik';
                            case 'food': return 'Menu Kuliner';
                            case 'digital': return 'Item Digital';
                            case 'service': return 'Layanan Jasa';
                            case 'plant': return 'Tanaman';
                            case 'fauna': return 'Hewan';
                            default: return 'Barang Fisik';
                          }
                        })()}):
                      </span>
                      <span style={{ fontSize: '0.64rem', color: theme.textMuted }}>
                        Simulasi Otomatis Sesuai Tipe Katalog yang Diklik
                      </span>
                    </div>

                    <div style={{
                      padding: '0.85rem',
                      borderRadius: '0.75rem',
                      backgroundColor: isDark ? '#064e3b' : '#dcfce7',
                      color: isDark ? '#ecfdf5' : '#14532d',
                      fontSize: '0.74rem',
                      lineHeight: 1.5,
                      whiteSpace: 'pre-wrap',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
                      border: `1px solid ${isDark ? 'rgba(16, 185, 129, 0.3)' : 'rgba(16, 185, 129, 0.2)'}`,
                      fontFamily: 'system-ui, sans-serif'
                    }}>
                      {(() => {
                        const websiteUrl = googleSettings.rekber_website_url || 'https://rekbersyariah.com';
                        let websiteDomain = 'rekbersyariah.com';
                        try {
                          websiteDomain = new URL(websiteUrl.startsWith('http') ? websiteUrl : `https://${websiteUrl}`).hostname || 'rekbersyariah.com';
                        } catch {}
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
                </div>

                {/* Bottom Save Action Bar */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  alignItems: 'center',
                  gap: '0.65rem',
                  paddingTop: '0.5rem'
                }}>
                  <button
                    type="button"
                    onClick={handleResetRekberDefaults}
                    disabled={savingSettings}
                    style={{
                      padding: '0.65rem 1.15rem',
                      borderRadius: '0.75rem',
                      border: `1px solid ${isDark ? 'rgba(239, 68, 68, 0.35)' : 'rgba(239, 68, 68, 0.25)'}`,
                      backgroundColor: 'transparent',
                      color: isDark ? '#fca5a5' : '#b91c1c',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: savingSettings ? 'not-allowed' : 'pointer'
                    }}
                  >
                    Reset Default Pabrik
                  </button>

                  <button
                    type="submit"
                    disabled={savingSettings}
                    style={{
                      padding: '0.65rem 1.45rem',
                      borderRadius: '0.75rem',
                      border: 'none',
                      backgroundColor: '#047857',
                      backgroundImage: 'linear-gradient(135deg, #047857 0%, #065f46 100%)',
                      color: '#ffffff',
                      fontSize: '0.8rem',
                      fontWeight: 800,
                      cursor: savingSettings ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)'
                    }}
                  >
                    {savingSettings ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                    <span>{savingSettings ? 'Menyimpan...' : 'Simpan Semua Perubahan'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* SUB-VIEW 4: PROFIL PERUSAHAAN, PT & KONTAK RESMI */}
          {canManageSystemSettings && masterSubView === 'company' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                flexWrap: 'wrap',
                padding: '0.75rem 1rem',
                borderRadius: '0.85rem',
                backgroundColor: theme.card,
                border: `1px solid ${theme.border}`
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setMasterSubView('menu');
                      updatePlatformUrl('master_data', null, null);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.45rem 0.85rem',
                      minHeight: '44px',
                      borderRadius: '0.65rem',
                      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9',
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    <ArrowLeft size={15} />
                    <span>Kembali ke Menu Master</span>
                  </button>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.9rem', fontWeight: 800, color: theme.textPrimary }}>
                      Profil Perusahaan & Kontak Resmi Platform
                    </div>
                    <div style={{ fontSize: '0.72rem', color: theme.textMuted }}>
                      Kelola Nama Brand, Badan Hukum (PT), Alamat Kantor, Telp, WhatsApp, Email, Website & Hak Cipta
                    </div>
                  </div>
                </div>
              </div>
              <ErrorBoundary sectionName="Profil Perusahaan & Kontak Resmi">
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AdminCompanyProfileConsole
                  token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
                  isDark={isDark}
                  onNotify={(msg, type) => setToastMsg({ text: msg, type: type || 'success' })}
                />
</React.Suspense>
              </ErrorBoundary>
            </div>
          )}

          {/* SUB-VIEW 6: MASTER FAQ & PERTANYAAN UMUM */}
          {canManageSystemSettings && masterSubView === 'faq' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                flexWrap: 'wrap',
                padding: '0.75rem 1rem',
                borderRadius: '0.85rem',
                backgroundColor: theme.card,
                border: `1px solid ${theme.border}`
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setMasterSubView('menu');
                      updatePlatformUrl('master_data', null, null);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.45rem 0.85rem',
                      minHeight: '44px',
                      borderRadius: '0.65rem',
                      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9',
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    <ArrowLeft size={15} />
                    <span>Kembali ke Menu Master</span>
                  </button>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.9rem', fontWeight: 800, color: theme.textPrimary }}>
                      Master FAQ (Pertanyaan Umum)
                    </div>
                    <div style={{ fontSize: '0.72rem', color: theme.textMuted }}>
                      Atur daftar pertanyaan & jawaban dinamis pada seluruh landing page Desktop, Tablet & Mobile
                    </div>
                  </div>
                </div>
              </div>
              <ErrorBoundary sectionName="Master FAQ Platform">
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AdminFaqMasterConsole
                  token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
                  isDark={isDark}
                  onNotify={(msg, type) => setToastMsg({ text: msg, type: type || 'success' })}
                />
</React.Suspense>
              </ErrorBoundary>
            </div>
          )}

          {/* SUB-VIEW 7: BRANDING & LOGO PLATFORM */}
          {(canManageSystemSettings || canAccessMasterData) && masterSubView === 'branding' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                flexWrap: 'wrap',
                padding: '0.75rem 1rem',
                borderRadius: '0.85rem',
                backgroundColor: theme.card,
                border: `1px solid ${theme.border}`
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setMasterSubView('menu');
                      updatePlatformUrl('master_data', null, null);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.45rem 0.85rem',
                      minHeight: '44px',
                      borderRadius: '0.65rem',
                      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9',
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    <ArrowLeft size={15} />
                    <span>Kembali ke Menu Master</span>
                  </button>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.9rem', fontWeight: 800, color: theme.textPrimary }}>
                      Branding & Logo Platform
                    </div>
                    <div style={{ fontSize: '0.72rem', color: theme.textMuted }}>
                      Logo Header Terang/Gelap, Favicon Browser & Identitas Visual Email
                    </div>
                  </div>
                </div>
              </div>
              <ErrorBoundary sectionName="Branding & Logo Platform">
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<PlatformBrandingConsole
                  token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
                  apiBaseUrl="/api"
                  isDark={isDark}
                  device="desktop"
                  canEdit={canManageSystemSettings}
                  showToast={(_type, msg) => setToastMsg({ text: msg, type: _type === 'error' ? 'error' : 'success' })}
                />
</React.Suspense>
              </ErrorBoundary>
            </div>
          )}

          {/* SUB-VIEW 5: MASTER KEBIJAKAN & LEGALITAS PLATFORM */}
          {canManageSystemSettings && masterSubView === 'policies' && (
            <ErrorBoundary sectionName="Manajemen Kebijakan Platform">
              <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<PlatformPolicyManager
                token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
                isDark={isDark}
                theme={theme}
                backLabel="Kembali ke Master Data"
                onBack={() => {
                  smartBack(() => {
                    setMasterSubView('menu');
                    updatePlatformUrl('master_data', null, null);
                  });
                }}
                onNotify={(msg, type) => setToastMsg({ text: msg, type: type || 'success' })}
              />
</React.Suspense>
            </ErrorBoundary>
          )}
        </div>}
    </>
  );
};
