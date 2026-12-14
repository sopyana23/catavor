import { normalizeQuickWANumber } from '../../../shared/whatsapp/quickStoreWhatsApp';
import React, { useEffect } from 'react';
import { getCatalogReportReasons, getReportingSectorMeta } from '../../../shared/reporting/reportReasons';
import { applyThumbnailErrorFallback, toProductCardThumbnailUrl } from '../../../shared/media/productThumbnailUrl';
import { MAX_REPORT_EMAIL_LENGTH, MAX_REPORT_NOTES_LENGTH, resolveLoggedInReporterEmail, submitPublicReport } from '../../../shared/reporting/submitReport';
import { FormattedText } from '../components/FormattedText';
import { buildWALink, resolveProductWAContact } from '../constants/catalogDomainConstants';
import { API_BASE } from '../utils/apiClient';
import { formatMarketplacePlatformPreview, getItemActionConfig, getMarketplaceCardLabel } from '../utils/storefrontOrderHelpers';
import { checkUrlSecurity } from '../utils/urlSecurity';
import { ArrowLeft, Briefcase, Building2, Check, CheckCircle2, ChevronRight, ExternalLink, HelpCircle, Loader, LogOut, Mail, MessageCircle, Package, PawPrint, Scale, Send, Share2, Shield, ShieldAlert, ShieldCheck, Smartphone, Sprout, Store, Utensils, X } from 'lucide-react';

function getReportingSectorInfo(targetType: 'store' | 'item', item?: any): { label: string; color: string; icon: any } {
  const meta = getReportingSectorMeta(targetType, item);
  const iconMap = {
    store: Store,
    service: Briefcase,
    food: Utensils,
    digital: Smartphone,
    property: Building2,
    fauna: PawPrint,
    plant: Sprout,
    physical: Package,
  };
  return { label: meta.label, color: meta.color, icon: iconMap[meta.key] || Package };
}

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface DesktopPublicOverlayModalsProps {
  actionMenuData: any;
  activePolicyModal: any;
  adminUser: any;
  formatPolicyEffectiveDate: any;
  formatRupiah: any;
  getCatalogItemUnit: any;
  getCleanDomain: (url?: string) => string;
  getStoreSlug: () => string | null;
  handleLogout: any;
  handleSafeExternalRedirect: any;
  handleShareItem: any;
  handleShareStore: any;
  isPublicPreviewMode?: boolean;
  isStoreOwner: any;
  isSubmittingReport: any;
  platformSettings: any;
  policies: any;
  reportEmail: any;
  reportFormError: any;
  reportModalData: any;
  reportNotes: any;
  reportReason: any;
  selectedFauna: any;
  setActionMenuData: FlexibleSetter;
  setActivePolicyModal: FlexibleSetter;
  setIsSubmittingReport: FlexibleSetter;
  setReportEmail: FlexibleSetter;
  setReportFormError: FlexibleSetter;
  setReportModalData: FlexibleSetter;
  setReportNotes: FlexibleSetter;
  setReportReason: FlexibleSetter;
  setShowMarketplacesSubMenu: FlexibleSetter;
  setShowPurchaseOptions: FlexibleSetter;
  setShowQuickPolicyModal: FlexibleSetter;
  setShowRekberExplainerModal: FlexibleSetter;
  setView: FlexibleSetter;
  settings: any;
  showMarketplacesSubMenu: any;
  showPurchaseOptions: any;
  showQuickPolicyModal: any;
  showRekberExplainerModal: any;
  showToast: (message: string, type?: 'success' | 'error' | 'info', actionLabel?: string, onAction?: () => void) => void;
  storeSlug: any;
  storeWAContacts: any[];
  trackAnalytics: any;
}

export const DesktopPublicOverlayModals: React.FC<DesktopPublicOverlayModalsProps> = ({
  actionMenuData,
  activePolicyModal,
  adminUser,
  formatPolicyEffectiveDate,
  formatRupiah,
  getCatalogItemUnit,
  getCleanDomain,
  getStoreSlug,
  handleLogout,
  handleSafeExternalRedirect,
  handleShareItem,
  handleShareStore,
  isPublicPreviewMode = false,
  isStoreOwner,
  isSubmittingReport,
  platformSettings,
  policies,
  reportEmail,
  reportFormError,
  reportModalData,
  reportNotes,
  reportReason,
  selectedFauna,
  setActionMenuData,
  setActivePolicyModal,
  setIsSubmittingReport,
  setReportEmail,
  setReportFormError,
  setReportModalData,
  setReportNotes,
  setReportReason,
  setShowMarketplacesSubMenu,
  setShowPurchaseOptions,
  setShowQuickPolicyModal,
  setShowRekberExplainerModal,
  setView,
  settings,
  showMarketplacesSubMenu,
  showPurchaseOptions,
  showQuickPolicyModal,
  showRekberExplainerModal,
  showToast,
  storeSlug,
  storeWAContacts,
  trackAnalytics
}) => {
  const generateRekberMessage = (
    product: any,
    shopSettings: any,
    pSettings: Record<string, string>
  ) => {
    const pType = (product?.product_type || 'physical') as string;
    const storeTitle = shopSettings?.store_title || 'Catavor';
    const prodName = product?.name || 'Item';
    const prodPrice = formatRupiah(product?.price || 0);
    const rekberUrl = pSettings?.rekber_website_url || 'https://rekbersyariah.com';
    const rekberDomain = getCleanDomain(rekberUrl);
    const rekberWA = (pSettings?.rekber_wa_number || '62811220227').trim();
    const cleanWA = normalizeQuickWANumber(rekberWA) || '62811220227';
    const waLink = `https://wa.me/${cleanWA}`;
    const waSection = ` atau hubungi WhatsApp Admin Rekber Syariah di *+${cleanWA}* agar dapat dibuatkan grup transaksi bersama`;

    const typeLabels: Record<string, string> = {
      physical: 'Barang Fisik',
      food: 'Menu Kuliner',
      digital: 'Item Digital',
      service: 'Layanan Jasa',
      plant: 'Tanaman',
      fauna: 'Hewan',
      property: 'Properti',
    };
    const itemTypeLabel = typeLabels[pType] || 'Item';

    let template = '';
    if (pType === 'food') {
      template = pSettings?.rekber_template_food || '';
    } else if (pType === 'digital') {
      template = pSettings?.rekber_template_digital || '';
    } else if (pType === 'service') {
      template = pSettings?.rekber_template_service || '';
    } else if (pType === 'plant') {
      template = pSettings?.rekber_template_plant || '';
    } else if (pType === 'fauna') {
      template = pSettings?.rekber_template_fauna || '';
    } else {
      template = pSettings?.rekber_template_physical || pSettings?.rekber_template_general || '';
    }

    if (!template) {
      if (pType === 'food') {
        template = `Halo *{store_title}*, saya ingin memesan menu kuliner berikut:

*Menu:* {item_name}
*Harga:* {item_price}

Saya ingin bertransaksi secara aman menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})*.

Mohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.

Terima kasih.`;
      } else if (pType === 'digital') {
        template = `Halo *{store_title}*, saya ingin membeli item digital berikut:

*Item:* {item_name}
*Harga:* {item_price}

Saya ingin bertransaksi menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})* agar file dan lisensi terlindungi secara aman.

Mohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.

Terima kasih.`;
      } else if (pType === 'service') {
        template = `Halo *{store_title}*, saya ingin memesan layanan jasa berikut:

*Layanan:* {item_name}
*Tarif:* {item_price}

Saya ingin bertransaksi menggunakan perlindungan escrow *Rekening Bersama Syariah ({rekber_website_domain})* agar dana aman selama masa pengerjaan.

Mohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.

Terima kasih.`;
      } else if (pType === 'plant') {
        template = `Halo *{store_title}*, saya ingin membeli tanaman berikut:

*Tanaman:* {item_name}
*Harga:* {item_price}

Saya ingin bertransaksi menggunakan perlindungan *Rekening Bersama Syariah ({rekber_website_domain})* agar dana aman hingga tanaman tiba dalam kondisi segar.

Mohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.

Terima kasih.`;
      } else if (pType === 'fauna') {
        template = `Halo *{store_title}*, saya berminat membeli / mengadopsi hewan berikut:

*Hewan:* {item_name}
*Harga:* {item_price}

Saya ingin bertransaksi menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})* dengan proteksi garansi hidup & kesehatan saat tiba.

Mohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.

Terima kasih.`;
      } else {
        template = `Halo *{store_title}*, saya berminat membeli produk berikut:

*Produk:* {item_name}
*Harga:* {item_price}

Saya ingin bertransaksi secara aman menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})*.

Mohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.

Terima kasih.`;
      }
    }

    const cleanTemplate = template
      .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
      .replace(/^[ \t]+/gm, '');

    return cleanTemplate
      .replace(/{store_title}/g, storeTitle)
      .replace(/{item_name}/g, prodName)
      .replace(/{product_name}/g, prodName)
      .replace(/{item_price}/g, prodPrice)
      .replace(/{product_price}/g, prodPrice)
      .replace(/{item_type_label}/g, itemTypeLabel)
      .replace(/{rekber_website_url}/g, rekberUrl)
      .replace(/{rekber_website_domain}/g, rekberDomain)
      .replace(/{rekber_wa_number}/g, cleanWA)
      .replace(/{rekber_wa_link}/g, waLink)
      .replace(/{rekber_wa_section}/g, waSection);
  };

  useEffect(() => {
    const hasOverlay = Boolean(
      showRekberExplainerModal ||
        reportModalData ||
        actionMenuData ||
        (showPurchaseOptions && selectedFauna) ||
        showQuickPolicyModal ||
        (activePolicyModal && policies[activePolicyModal]),
    );
    if (!hasOverlay) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (showRekberExplainerModal) {
        setShowRekberExplainerModal(false);
        return;
      }
      if (reportModalData) {
        if (!isSubmittingReport) {
          setReportModalData(null);
          setReportFormError(null);
        }
        return;
      }
      if (actionMenuData) {
        setActionMenuData(null);
        return;
      }
      if (showPurchaseOptions && selectedFauna) {
        if (showMarketplacesSubMenu) {
          setShowMarketplacesSubMenu(false);
          return;
        }
        setShowPurchaseOptions(false);
        setShowMarketplacesSubMenu(false);
        return;
      }
      if (showQuickPolicyModal) {
        setShowQuickPolicyModal(null);
        return;
      }
      if (activePolicyModal && policies[activePolicyModal]) {
        setActivePolicyModal(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activePolicyModal,
    actionMenuData,
    isSubmittingReport,
    policies,
    reportModalData,
    selectedFauna,
    setActionMenuData,
    setActivePolicyModal,
    setReportFormError,
    setReportModalData,
    setShowMarketplacesSubMenu,
    setShowPurchaseOptions,
    setShowQuickPolicyModal,
    setShowRekberExplainerModal,
    showMarketplacesSubMenu,
    showPurchaseOptions,
    showQuickPolicyModal,
    showRekberExplainerModal,
  ]);

  return (
    <>
{activePolicyModal && policies[activePolicyModal] && (
        <div onClick={() => setActivePolicyModal(null)} style={{ position: 'fixed', inset: 0, zIndex: 9999, backgroundColor: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="catavor-policy-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="glass-panel animate-fade-in"
            style={{ width: '100%', maxWidth: '680px', maxHeight: '85vh', display: 'flex', flexDirection: 'column', borderRadius: '1.25rem', overflow: 'hidden', border: '1px solid rgba(255, 255, 255, 0.12)', boxShadow: '0 25px 60px rgba(0,0,0,0.7)', background: 'linear-gradient(180deg, rgba(15, 23, 42, 0.98) 0%, rgba(10, 15, 26, 0.98) 100%)', ['--text-primary' as any]: '#f8fafc', ['--text-secondary' as any]: '#cbd5e1', ['--text-muted' as any]: '#94a3b8', ['--border-light' as any]: 'rgba(148, 163, 184, 0.22)' }}
          >
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid rgba(255, 255, 255, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(15, 23, 42, 0.95)' }}>
              <div>
                <h3 id="catavor-policy-modal-title" style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#ffffff' }}>
                  {policies[activePolicyModal].title}
                </h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.35rem' }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#38bdf8', background: 'rgba(56, 189, 248, 0.12)', padding: '0.15rem 0.6rem', borderRadius: '999px', border: '1px solid rgba(56, 189, 248, 0.25)' }}>
                    Dokumen Resmi
                  </span>
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                    Terakhir diperbarui: {formatPolicyEffectiveDate(policies[activePolicyModal].effective_date || (policies[activePolicyModal] as any).updated_at)}
                  </span>
                </div>
              </div>
              <button 
                type="button"
                aria-label="Tutup dokumen kebijakan"
                onClick={() => setActivePolicyModal(null)} 
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '0.4rem', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={20} />
              </button>
            </div>
            <div style={{ padding: '1.75rem 1.5rem', overflowY: 'auto', flex: 1, color: '#cbd5e1', fontSize: '0.88rem', lineHeight: '1.7' }}>
              <FormattedText text={policies[activePolicyModal].content} />
            </div>
            <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid rgba(255, 255, 255, 0.1)', background: 'rgba(15, 23, 42, 0.95)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                Perlindungan Data & UU PDP Compliant
              </span>
              <button 
                type="button"
                className="btn-primary" 
                onClick={() => setActivePolicyModal(null)} 
                style={{ padding: '0.5rem 1.35rem', fontSize: '0.82rem', borderRadius: '0.5rem' }}
              >
                Tutup & Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
{showQuickPolicyModal && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }} onClick={() => setShowQuickPolicyModal(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="catavor-quick-policy-modal-title" className="glass-panel animate-scale-up" style={{ width: '100%', maxWidth: '560px', maxHeight: '80vh', display: 'flex', flexDirection: 'column', padding: '1.5rem', borderRadius: '1.25rem', border: '1px solid rgba(255,255,255,0.15)', background: 'linear-gradient(180deg, rgba(15, 23, 42, 0.98) 0%, rgba(9, 14, 26, 0.99) 100%)', boxShadow: '0 25px 60px rgba(0, 0, 0, 0.8)', ['--text-primary' as any]: '#f8fafc', ['--text-secondary' as any]: '#cbd5e1', ['--text-muted' as any]: '#94a3b8', ['--border-light' as any]: 'rgba(148, 163, 184, 0.22)' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '0.85rem', borderBottom: '1px solid rgba(255,255,255,0.1)', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <ShieldCheck size={20} style={{ color: 'var(--primary)' }} />
                <span id="catavor-quick-policy-modal-title" style={{ fontSize: '1.05rem', fontWeight: 800, color: '#ffffff' }}>
                  {showQuickPolicyModal === 'terms' ? 'Syarat & Ketentuan' : showQuickPolicyModal === 'privacy' ? 'Kebijakan Privasi' : 'Ketentuan Penggunaan'}
                </span>
              </div>
              <button type="button" aria-label="Tutup dialog kebijakan" onClick={() => setShowQuickPolicyModal(null)} style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: '0.25rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <X size={18} />
              </button>
            </div>
            
            <div style={{ flex: 1, overflowY: 'auto', paddingRight: '0.35rem', fontSize: '0.85rem', color: '#cbd5e1', lineHeight: 1.6 }}>
              <FormattedText text={policies[showQuickPolicyModal]?.content || 'Memuat dokumen...'} />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.25rem', paddingTop: '0.85rem', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
              <button type="button" className="btn-primary" onClick={() => setShowQuickPolicyModal(null)} style={{ width: 'auto', padding: '0.6rem 1.35rem', fontSize: '0.85rem', fontWeight: 700, borderRadius: '0.5rem' }}>
                Saya Mengerti &amp; Tutup
              </button>
            </div>
          </div>
        </div>
      )}
{showPurchaseOptions && selectedFauna && (() => {
        const normalizedLinks = selectedFauna.detailed_info?.purchase_links || [
          ...(selectedFauna.detailed_info?.shopee_url ? [{ platform: 'Shopee', url: selectedFauna.detailed_info.shopee_url }] : []),
          ...(selectedFauna.detailed_info?.tokopedia_url ? [{ platform: 'Tokopedia', url: selectedFauna.detailed_info.tokopedia_url }] : []),
          ...(selectedFauna.detailed_info?.lazada_url ? [{ platform: 'Lazada', url: selectedFauna.detailed_info.lazada_url }] : []),
          ...(selectedFauna.detailed_info?.bukalapak_url ? [{ platform: 'Bukalapak', url: selectedFauna.detailed_info.bukalapak_url }] : []),
          ...(selectedFauna.detailed_info?.custom_shop_url ? [{ platform: selectedFauna.detailed_info.custom_shop_name || 'Marketplace', url: selectedFauna.detailed_info.custom_shop_url }] : [])
        ].filter(link => link.platform && link.url);

        const isItemWARekberEnabled = selectedFauna.detailed_info?.enable_wa_rekber !== undefined
          ? Boolean(selectedFauna.detailed_info.enable_wa_rekber)
          : (selectedFauna.attributes?.enable_wa_rekber !== undefined ? Boolean(selectedFauna.attributes.enable_wa_rekber) : true);

        const isItemWADirectEnabled = selectedFauna.detailed_info?.enable_wa_direct !== undefined
          ? Boolean(selectedFauna.detailed_info.enable_wa_direct)
          : (selectedFauna.attributes?.enable_wa_direct !== undefined ? Boolean(selectedFauna.attributes.enable_wa_direct) : true);

        const isProperty = selectedFauna.product_type === 'property';
        const itemWA = resolveProductWAContact(selectedFauna, storeWAContacts, settings.whatsapp_number);
        const hasPhone = Boolean(itemWA.cleanNumber);
        const showRekberOption = !isProperty && hasPhone && settings.enable_wa_rekber !== false && isItemWARekberEnabled && platformSettings.rekber_enabled !== '0';
        const showDirectOption = hasPhone && settings.enable_wa_direct !== false && isItemWADirectEnabled;
        const hasAnyOptions = normalizedLinks.length > 0 || showRekberOption || showDirectOption;

        return (
          <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }} onClick={() => { setShowPurchaseOptions(false); setShowMarketplacesSubMenu(false); }}>
            <div data-purchase-modal="true" role="dialog" aria-modal="true" aria-labelledby="catavor-purchase-modal-title" className="glass-panel animate-scale-up catavor-public-modal" style={{ width: '100%', maxWidth: '520px', padding: '1.75rem', borderRadius: '1.25rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card)', boxShadow: '0 25px 60px rgba(0, 0, 0, 0.45)', display: 'flex', flexDirection: 'column', maxHeight: '85vh' }} onClick={(e) => e.stopPropagation()}>
              {/* Standard Header */}
              {(() => {
                const actionConfig = getItemActionConfig(selectedFauna, platformSettings?.rekber_partner_name);
                const HeaderIcon = actionConfig.Icon;
                return (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '0.85rem', borderBottom: '1px solid var(--border-light)', marginBottom: '0.9rem', flexShrink: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                        <div className="catavor-public-modal-icon" style={{ width: '36px', height: '36px', borderRadius: '0.5rem', backgroundColor: 'var(--primary-glow)', color: 'var(--primary-strong, var(--primary))', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          {showMarketplacesSubMenu 
                            ? (selectedFauna.product_type === 'service' ? <Briefcase size={20} /> : <Store size={20} />)
                            : <HeaderIcon size={20} />}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <h3 id="catavor-purchase-modal-title" style={{ fontSize: '1.12rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.02em' }}>
                            {showMarketplacesSubMenu 
                              ? actionConfig.marketplaceSubmenuTitle
                              : actionConfig.modalTitle}
                          </h3>
                          <span style={{ fontSize: '0.72rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700 }}>
                            {showMarketplacesSubMenu 
                              ? actionConfig.marketplaceSubmenuSubtitle(normalizedLinks.length)
                              : `${actionConfig.badgeText} • Transaksi Resmi`}
                          </span>
                        </div>
                      </div>
                      <button type="button" className="catavor-public-modal-control" aria-label="Tutup dialog pembelian" onClick={() => { setShowPurchaseOptions(false); setShowMarketplacesSubMenu(false); }} style={{ width: '32px', height: '32px', borderRadius: '8px', border: '1px solid var(--border-light)', background: 'var(--bg-card-hover)', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, flexShrink: 0 }}><X size={16} /></button>
                    </div>

                    {/* Content Body */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem', flex: 1, minHeight: 0, overflow: showMarketplacesSubMenu ? 'hidden' : 'auto', overscrollBehavior: 'contain', maxHeight: '58vh' }}>
                      {showMarketplacesSubMenu ? (
                        <>
                          <p style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', margin: 0, lineHeight: 1.4, flexShrink: 0 }}>
                            {actionConfig.marketplaceSubmenuIntro}
                          </p>
                          <div className="catavor-purchase-marketplace-list" style={{ maxHeight: 'min(48vh, 360px)' }}>
                            {normalizedLinks.map((link: any, index: number) => {
                              const sec = checkUrlSecurity(link.url);
                              return (
                                <a
                                  key={index}
                                  className="catavor-public-modal-card catavor-purchase-marketplace-item"
                                  href={sec.isSafe ? sec.sanitizedUrl : '#'}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => {
                                    if (!isPublicPreviewMode) {
                                      trackAnalytics('marketplace_click', selectedFauna.id, selectedFauna.product_type, { product_name: selectedFauna.name, platform: link.platform });
                                    } else {
                                      showToast('Mode Pratinjau: Membuka uji tautan toko online (tidak dihitung ke analitik)', 'info');
                                    }
                                    handleSafeExternalRedirect(link.url, e);
                                  }}
                                  style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minHeight: '52px', padding: '0.72rem 1rem', borderRadius: '0.75rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card-hover)', color: 'var(--text-primary)', textDecoration: 'none', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', flexShrink: 0 }}
                                >
                                  <div className="catavor-public-modal-icon" style={{ width: '36px', height: '36px', borderRadius: '0.5rem', backgroundColor: 'var(--primary-glow)', color: 'var(--primary-strong, var(--primary))', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    {selectedFauna.product_type === 'service' ? <Briefcase size={18} /> : <Store size={18} />}
                                  </div>
                                  <span style={{ flex: 1, minWidth: 0, fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3, whiteSpace: 'normal', overflowWrap: 'break-word' }}>
                                    {getMarketplaceCardLabel(link.platform, selectedFauna.product_type)}
                                  </span>
                                  <ExternalLink size={16} style={{ color: 'var(--primary-strong, var(--primary))', opacity: 0.9, flexShrink: 0 }} />
                                </a>
                              );
                            })}
                          </div>
                        </>
                      ) : (
                        <>
                          {(() => {
                            const thumbSrc =
                              (Array.isArray(selectedFauna.detailed_info?.images) && selectedFauna.detailed_info.images.length > 0
                                ? selectedFauna.detailed_info.images[0]
                                : selectedFauna.image_url) || '';
                            return (
                              <div
                                className="catavor-public-modal-card"
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.85rem',
                                  padding: '0.7rem 0.9rem',
                                  borderRadius: '0.75rem',
                                  border: '1px solid var(--border-light)',
                                  backgroundColor: 'var(--bg-deep)',
                                  flexShrink: 0,
                                }}
                              >
                                {thumbSrc && (
                                  <img
                                    src={toProductCardThumbnailUrl(thumbSrc)}
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                    onError={(e) => {
                                      const orig = thumbSrc.trim();
                                      const el = e.currentTarget;
                                      const isSameNode = el.dataset.thumbOrig === orig;
                                      if ((!isSameNode || el.dataset.thumbStage !== 'original') && orig && toProductCardThumbnailUrl(orig) !== orig) {
                                        applyThumbnailErrorFallback(el, orig);
                                      } else {
                                        el.style.display = 'none';
                                      }
                                    }}
                                    style={{ width: '48px', height: '48px', borderRadius: '0.55rem', objectFit: 'cover', flexShrink: 0, backgroundColor: 'var(--bg-card-hover)' }}
                                  />
                                )}
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {selectedFauna.name}
                                  </div>
                                  <div style={{ fontSize: '0.94rem', fontWeight: 800, color: 'var(--primary-strong, var(--primary))', marginTop: '0.1rem' }}>
                                    {formatRupiah(selectedFauna.price)}
                                  </div>
                                </div>
                              </div>
                            );
                          })()}

                          <p style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', margin: '0 0 0.15rem 0', lineHeight: 1.4 }}>
                            {actionConfig.modalSubtitle}
                          </p>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                            {normalizedLinks.length === 1 && (() => {
                              const singleLink = normalizedLinks[0];
                              const sec = checkUrlSecurity(singleLink.url);
                              return (
                                <a
                                  className="catavor-public-modal-card catavor-purchase-marketplace-item"
                                  href={sec.isSafe ? sec.sanitizedUrl : '#'}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => {
                                    if (!isPublicPreviewMode) {
                                      trackAnalytics('marketplace_click', selectedFauna.id, selectedFauna.product_type, { product_name: selectedFauna.name, platform: singleLink.platform });
                                    } else {
                                      showToast('Mode Pratinjau: Membuka uji tautan toko online (tidak dihitung ke analitik)', 'info');
                                    }
                                    handleSafeExternalRedirect(singleLink.url, e);
                                  }}
                                  style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minHeight: '52px', padding: '0.75rem 1rem', borderRadius: '0.75rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card-hover)', color: 'var(--text-primary)', textDecoration: 'none', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}
                                >
                                  <div className="catavor-public-modal-icon" style={{ width: '36px', height: '36px', borderRadius: '0.5rem', backgroundColor: 'var(--primary-glow)', color: 'var(--primary-strong, var(--primary))', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    {selectedFauna.product_type === 'service' ? <Briefcase size={18} /> : <Store size={18} />}
                                  </div>
                                  <span style={{ flex: 1, minWidth: 0, fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3, whiteSpace: 'normal', overflowWrap: 'break-word' }}>
                                    {getMarketplaceCardLabel(singleLink.platform, selectedFauna.product_type)}
                                  </span>
                                  <ExternalLink size={16} style={{ color: 'var(--primary-strong, var(--primary))', opacity: 0.9, flexShrink: 0 }} />
                                </a>
                              );
                            })()}

                            {normalizedLinks.length >= 2 && (
                              <button
                                type="button"
                                className="catavor-public-modal-card"
                                onClick={() => setShowMarketplacesSubMenu(true)}
                                style={{ width: '100%', textAlign: 'left', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: '0.85rem', padding: '0.8rem 1.05rem', borderRadius: '0.75rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card-hover)', color: 'var(--text-primary)', cursor: 'pointer', transition: 'var(--transition-smooth)', boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}
                              >
                                <div className="catavor-public-modal-icon" style={{ width: '38px', height: '38px', borderRadius: '0.5rem', backgroundColor: 'var(--primary-glow)', color: 'var(--primary-strong, var(--primary))', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                  {selectedFauna.product_type === 'service' ? <Briefcase size={20} /> : <Store size={20} />}
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <span style={{ fontSize: '0.9rem', fontWeight: 700, display: 'block', color: 'var(--text-primary)' }}>
                                    {actionConfig.marketplaceTitle}
                                  </span>
                                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.1rem' }}>
                                    {actionConfig.marketplaceSubtitle(normalizedLinks.length, formatMarketplacePlatformPreview(normalizedLinks))}
                                  </span>
                                </div>
                                <ChevronRight size={16} style={{ color: 'var(--primary-strong, var(--primary))', opacity: 0.9, flexShrink: 0 }} />
                              </button>
                            )}

                            {showRekberOption && (
                              <div
                                className="catavor-public-modal-card"
                                style={{
                                  display: 'flex',
                                  alignItems: 'stretch',
                                  padding: 0,
                                  borderRadius: '0.75rem',
                                  border: '1px solid var(--border-light)',
                                  backgroundColor: 'var(--bg-card-hover)',
                                  transition: 'var(--transition-smooth)',
                                  boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                                  overflow: 'hidden',
                                }}
                              >
                                <a
                                  href={buildWALink(itemWA.cleanNumber, generateRekberMessage(selectedFauna, settings, platformSettings))}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() => {
                                    if (isPublicPreviewMode) {
                                      showToast('Mode Pratinjau: Membuka uji tautan WhatsApp (klik tidak dihitung ke analitik)', 'info');
                                    } else {
                                      trackAnalytics('rekber_click', selectedFauna.id, selectedFauna.product_type);
                                    }
                                  }}
                                  style={{
                                    flex: 1,
                                    minWidth: 0,
                                    minHeight: '56px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.85rem',
                                    padding: '0.85rem 0.75rem 0.85rem 1.05rem',
                                    color: 'var(--text-primary)',
                                    textDecoration: 'none',
                                  }}
                                >
                                  <div className="catavor-public-modal-icon" style={{ width: '38px', height: '38px', borderRadius: '0.5rem', backgroundColor: 'var(--primary-glow)', color: 'var(--primary-strong, var(--primary))', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    <ShieldCheck size={20} />
                                  </div>
                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <span style={{ fontSize: '0.9rem', fontWeight: 700, display: 'block', color: 'var(--text-primary)' }}>
                                      {actionConfig.rekberTitle}
                                    </span>
                                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.1rem' }}>
                                      {actionConfig.rekberSubtitle}
                                    </span>
                                  </div>
                                  <ChevronRight size={16} style={{ color: 'var(--primary-strong, var(--primary))', opacity: 0.85, flexShrink: 0 }} />
                                </a>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setShowRekberExplainerModal(true);
                                  }}
                                  style={{
                                    minWidth: '48px',
                                    minHeight: '56px',
                                    background: 'none',
                                    border: 'none',
                                    borderLeft: '1px solid var(--border-light)',
                                    color: 'var(--primary-strong, var(--primary))',
                                    cursor: 'pointer',
                                    padding: '0 0.75rem',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    opacity: 0.9,
                                    transition: 'var(--transition-smooth)',
                                    flexShrink: 0,
                                  }}
                                  title="Pelajari apa itu Rekber Syariah"
                                  aria-label="Pelajari apa itu Rekber Syariah"
                                >
                                  <HelpCircle size={18} />
                                </button>
                              </div>
                            )}

                            {showDirectOption && (
                              <a 
                                className="catavor-public-modal-card"
                                href={buildWALink(itemWA.cleanNumber, 
                                  selectedFauna.product_type === 'property'
                                    ? `Halo *${settings.store_title || 'Catavor'}*, saya tertarik dengan listing properti berikut:\n*${selectedFauna.name}* (${selectedFauna.attributes?.transaction_type || 'Dijual'} - Harga: ${formatRupiah(selectedFauna.price)})\n\nMohon informasi detail mengenai legalitas/dokumen serta ketersediaan jadwal untuk survey lokasi langsung. Terima kasih.`
                                    : selectedFauna.product_type === 'service'
                                    ? `Halo *${settings.store_title || 'Catavor'}*, saya tertarik untuk berkonsultasi & memesan layanan jasa berikut:\n*${selectedFauna.name}* (Tarif: ${formatRupiah(selectedFauna.price)})\n\nBerikut ringkasan kebutuhan / kendala saya: [...]\nMohon info mengenai estimasi waktu dan ketersediaan jadwal pengerjaan. Terima kasih.`
                                    : selectedFauna.product_type === 'food'
                                    ? `Halo *${settings.store_title || 'Catavor'}*, saya ingin memesan menu kuliner berikut:\n*${selectedFauna.name}* (Harga: ${formatRupiah(selectedFauna.price)} / ${getCatalogItemUnit(selectedFauna)})\n\nJumlah Pesanan: [1] ${getCatalogItemUnit(selectedFauna)}\nCatatan / Level Pedas / Varian: [...]\nAlamat Pengiriman (jika pesan antar): [...]\nMohon info ketersediaan menu dan total estimasi pengiriman. Terima kasih.`
                                    : selectedFauna.product_type === 'digital'
                                    ? `Halo *${settings.store_title || 'Catavor'}*, saya ingin membeli produk digital berlisensi resmi berikut:\n*${selectedFauna.name}* (Harga: ${formatRupiah(selectedFauna.price)})\n\nMohon instruksi pembayaran dan link pengiriman file digital resminya. Terima kasih.`
                                    : selectedFauna.product_type === 'fauna'
                                    ? `Halo *${settings.store_title || 'Catavor'}*, saya tertarik membeli / mengadopsi hewan berikut:\n*${selectedFauna.name}* (Harga: ${formatRupiah(selectedFauna.price)})\n\nMohon info ketersediaan, kondisi kesehatan, dan opsi pengiriman bergaransi hidup. Terima kasih.`
                                    : `Halo ${settings.store_title || 'Catavor'}, saya tertarik untuk membeli *${selectedFauna.name}* (Harga: ${formatRupiah(selectedFauna.price)}) secara langsung.`
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => {
                                  if (isPublicPreviewMode) {
                                    showToast('Mode Pratinjau: Membuka uji tautan WhatsApp (klik tidak dihitung ke analitik)', 'info');
                                  } else {
                                    trackAnalytics('direct_wa_click', selectedFauna.id, selectedFauna.product_type);
                                  }
                                }}
                                style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', padding: '0.85rem 1.15rem', borderRadius: '0.75rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card-hover)', color: 'var(--text-primary)', textDecoration: 'none', transition: 'var(--transition-smooth)', boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}
                              >
                                <div className="catavor-public-modal-icon" style={{ width: '38px', height: '38px', borderRadius: '0.5rem', backgroundColor: 'var(--primary-glow)', color: 'var(--primary-strong, var(--primary))', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                  <MessageCircle size={20} />
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <span style={{ fontSize: '0.9rem', fontWeight: 700, display: 'block', color: 'var(--text-primary)' }}>
                                    {actionConfig.directActionTitle}
                                  </span>
                                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.1rem' }}>
                                    {actionConfig.directActionSubtitle}
                                  </span>
                                </div>
                                <ChevronRight size={16} style={{ color: 'var(--primary-strong, var(--primary))', opacity: 0.85, flexShrink: 0 }} />
                              </a>
                            )}

                            {!hasAnyOptions && (
                              <div className="catavor-public-modal-card" style={{ padding: '1.25rem 1rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-card-hover)', border: '1px solid var(--border-light)', textAlign: 'center' }}>
                                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0 }}>
                                  Metode pembelian online belum diaktifkan untuk item katalog ini.
                                </p>
                              </div>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </>
                );
              })()}

              {/* Footer */}
              <div style={{ marginTop: '1.25rem', paddingTop: '0.85rem', borderTop: '1px solid var(--border-light)', display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                {showMarketplacesSubMenu ? (
                  <button 
                    type="button" 
                    className="btn-secondary catavor-public-modal-control"
                    onClick={() => setShowMarketplacesSubMenu(false)}
                    style={{ padding: '0.65rem 1.25rem', borderRadius: '0.55rem', fontSize: '0.85rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', transition: 'var(--transition-smooth)' }}
                  >
                    <ArrowLeft size={16} /> Pilihan Lain
                  </button>
                ) : (
                  <button 
                    type="button" 
                    className="btn-secondary catavor-public-modal-control"
                    onClick={() => setShowPurchaseOptions(false)} 
                    style={{ padding: '0.65rem 1.25rem', borderRadius: '0.55rem', fontSize: '0.85rem', fontWeight: 700, cursor: 'pointer', transition: 'var(--transition-smooth)' }}
                  >
                    Tutup
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}
{actionMenuData && (
        <div 
          className="modal-overlay" 
          onClick={() => setActionMenuData(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            padding: '1.25rem'
          }}
        >
          <div 
            className="glass-panel animate-scale-up" 
            role="dialog"
            aria-modal="true"
            aria-labelledby="desktop-action-menu-title"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '440px',
              padding: '1.5rem',
              borderRadius: '1.25rem',
              border: '1px solid var(--border-light)',
              background: 'var(--bg-card)',
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.45)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem'
            }}
          >
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-light)', paddingBottom: '0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--primary-glow)',
                  border: '1px solid var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--primary)',
                  flexShrink: 0
                }}>
                  {actionMenuData.type === 'store' ? <Store size={18} /> : <Package size={18} />}
                </div>
                <div>
                  <h3 id="desktop-action-menu-title" style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                    {actionMenuData.type === 'admin_menu'
                      ? (settings.store_title || storeSlug || 'Pengelola Katalog')
                      : actionMenuData.type === 'store' 
                        ? (settings.store_title || 'Katalog Digital') 
                        : (actionMenuData.item?.name || 'Item Katalog')}
                  </h3>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    {actionMenuData.type === 'admin_menu'
                      ? (adminUser?.email ? `Akun: ${adminUser.email}` : 'Opsi & Pengaturan Cepat')
                      : actionMenuData.type === 'store' 
                        ? 'Opsi dan menu katalog' 
                        : `${actionMenuData.item?.class || 'Produk'} • ${formatRupiah(actionMenuData.item?.price)}`}
                  </span>
                </div>
              </div>
              <button 
                type="button" 
                aria-label="Tutup menu"
                onClick={() => setActionMenuData(null)}
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '4px', borderRadius: '6px' }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Options List */}
            {actionMenuData.type === 'admin_menu' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {/* Option 1: Bagikan */}
                <button
                  type="button"
                  onClick={() => {
                    setActionMenuData(null);
                    handleShareStore();
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.85rem',
                    padding: '0.9rem 1.1rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    borderRadius: '0.85rem',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.2s',
                    color: 'var(--text-primary)'
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--primary)'; e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-light)'; e.currentTarget.style.backgroundColor = 'var(--bg-deep)'; }}
                >
                  <div style={{ width: '40px', height: '40px', borderRadius: '0.65rem', backgroundColor: 'var(--primary-glow)', border: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary-strong, var(--primary))', flexShrink: 0 }}>
                    <Share2 size={18} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <span style={{ fontSize: '0.88rem', fontWeight: 700, display: 'block', color: 'var(--text-primary)' }}>
                      Bagikan Katalog
                    </span>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                      Salin tautan atau bagikan QR code katalog ini
                    </span>
                  </div>
                  <ChevronRight size={18} style={{ color: 'var(--text-muted)' }} />
                </button>

                {/* Option 2: Keluar / Logout */}
                <button
                  type="button"
                  onClick={() => {
                    setActionMenuData(null);
                    handleLogout();
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.85rem',
                    padding: '0.9rem 1.1rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    borderRadius: '0.85rem',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.2s',
                    color: 'var(--text-primary)'
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--status-closed-border, rgba(220, 38, 38, 0.35))'; e.currentTarget.style.backgroundColor = 'var(--status-closed-bg, rgba(220, 38, 38, 0.08))'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-light)'; e.currentTarget.style.backgroundColor = 'var(--bg-deep)'; }}
                >
                  <div style={{ width: '40px', height: '40px', borderRadius: '0.65rem', backgroundColor: 'var(--status-closed-bg, rgba(220, 38, 38, 0.10))', border: '1px solid var(--status-closed-border, rgba(220, 38, 38, 0.28))', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--status-closed-text, #991b1b)', flexShrink: 0 }}>
                    <LogOut size={18} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <span style={{ fontSize: '0.88rem', fontWeight: 700, display: 'block', color: 'var(--status-closed-text, #991b1b)' }}>
                      Keluar Akun
                    </span>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                      Akhiri sesi login pengelola katalog
                    </span>
                  </div>
                  <ChevronRight size={18} style={{ color: 'var(--status-closed-text, #991b1b)' }} />
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {/* Option 1: Bagikan */}
                <button
                  type="button"
                  onClick={() => {
                    if (actionMenuData.type === 'store') {
                      handleShareStore();
                    } else {
                      handleShareItem(actionMenuData.item);
                    }
                    setActionMenuData(null);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.85rem',
                    padding: '0.9rem 1.1rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    borderRadius: '0.85rem',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.2s',
                    color: 'var(--text-primary)'
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--primary)'; e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-light)'; e.currentTarget.style.backgroundColor = 'var(--bg-deep)'; }}
                >
                  <div style={{ width: '40px', height: '40px', borderRadius: '0.65rem', backgroundColor: 'var(--primary-glow)', border: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary-strong, var(--primary))', flexShrink: 0 }}>
                    <Share2 size={18} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <span style={{ fontSize: '0.88rem', fontWeight: 700, display: 'block', color: 'var(--text-primary)' }}>
                      {actionMenuData.type === 'store' ? 'Bagikan Katalog' : 'Bagikan Item Ini'}
                    </span>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                      {actionMenuData.type === 'store' 
                        ? 'Salin tautan atau bagikan QR code katalog ini' 
                        : 'Salin tautan langsung item untuk dibagikan ke chat & medsos'}
                    </span>
                  </div>
                  <ChevronRight size={18} style={{ color: 'var(--text-muted)' }} />
                </button>

                {/* Option 2: Kelola Inventaris for Store (Owner), or Laporkan for Public */}
                {isStoreOwner ? (
                  actionMenuData.type === 'store' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActionMenuData(null);
                        setView('admin');
                        const slug = getStoreSlug();
                        if (slug) window.history.pushState({}, '', `/${slug}/admin/items`);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.85rem',
                        padding: '0.9rem 1.1rem',
                        backgroundColor: 'var(--bg-deep)',
                        border: '1px solid var(--border-light)',
                        borderRadius: '0.85rem',
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'all 0.2s',
                        color: 'var(--text-primary)'
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--primary)'; e.currentTarget.style.backgroundColor = 'var(--primary-glow)'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-light)'; e.currentTarget.style.backgroundColor = 'var(--bg-deep)'; }}
                    >
                      <div style={{ width: '40px', height: '40px', borderRadius: '0.65rem', backgroundColor: 'var(--primary-glow)', border: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary-strong, var(--primary))', flexShrink: 0 }}>
                        <Package size={18} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <span style={{ fontSize: '0.88rem', fontWeight: 700, display: 'block', color: 'var(--primary-strong, var(--primary))' }}>
                          Kelola Inventaris & Katalog
                        </span>
                        <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                          Atur daftar produk, tambah item baru, atau kelola kategori
                        </span>
                      </div>
                      <ChevronRight size={18} style={{ color: 'var(--primary-strong, var(--primary))' }} />
                    </button>
                  ) : null
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const savedData = actionMenuData;
                      setActionMenuData(null);
                      const initialReasons = getCatalogReportReasons(savedData.type as any, savedData.item);
                      setReportReason(initialReasons[0]?.id || 'other');
                      setReportNotes('');
                      setReportEmail(resolveLoggedInReporterEmail());
                      setTimeout(() => {
                        setReportModalData(savedData);
                      }, 80);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.85rem',
                      padding: '0.9rem 1.1rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)',
                      borderRadius: '0.85rem',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.2s',
                      color: 'var(--text-primary)'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--status-closed-border, rgba(220, 38, 38, 0.35))'; e.currentTarget.style.backgroundColor = 'var(--status-closed-bg, rgba(220, 38, 38, 0.08))'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-light)'; e.currentTarget.style.backgroundColor = 'var(--bg-deep)'; }}
                  >
                    <div style={{ width: '40px', height: '40px', borderRadius: '0.65rem', backgroundColor: 'var(--status-closed-bg, rgba(220, 38, 38, 0.10))', border: '1px solid var(--status-closed-border, rgba(220, 38, 38, 0.28))', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--status-closed-text, #991b1b)', flexShrink: 0 }}>
                      <ShieldAlert size={18} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <span style={{ fontSize: '0.88rem', fontWeight: 700, display: 'block', color: 'var(--status-closed-text, #991b1b)' }}>
                        {actionMenuData.type === 'store' ? 'Laporkan Katalog Ini' : 'Laporkan Item Ini'}
                      </span>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                        {actionMenuData.type === 'store' 
                          ? 'Laporkan jika katalog memuat konten, komoditas, atau layanan terlarang' 
                          : 'Laporkan jika item palsu, berbahaya, menyesatkan, atau melanggar aturan'}
                      </span>
                    </div>
                    <ChevronRight size={18} style={{ color: 'var(--status-closed-text, #991b1b)' }} />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
{reportModalData && (() => {
        const reasonList = getCatalogReportReasons(reportModalData.type as any, reportModalData.item);
        const sectorInfo = getReportingSectorInfo(reportModalData.type as any, reportModalData.item);
        const SectorIcon = sectorInfo.icon;
        const targetTitle = reportModalData.type === 'store'
          ? (settings.store_title ? `Katalog ${settings.store_title}` : 'Profil Katalog Toko Ini')
          : (reportModalData.item?.name || 'Item Katalog');

        return (
          <div 
            className="modal-overlay" 
            onClick={() => {
              if (isSubmittingReport) return;
              setReportModalData(null);
              setReportFormError(null);
            }}
            style={{ 
              position: 'fixed',
              inset: 0,
              zIndex: 9999, 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              backgroundColor: 'rgba(0, 0, 0, 0.65)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              padding: '1.25rem'
            }}
          >
            <div 
              className="animate-scale-up catavor-public-modal" 
              data-report-modal="true"
              role="dialog"
              aria-modal="true"
              aria-labelledby="catavor-report-modal-title"
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: '560px',
                height: 'auto',
                maxHeight: 'min(90vh, 760px)',
                borderRadius: '16px',
                border: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-card)',
                boxShadow: '0 24px 64px -12px rgba(0, 0, 0, 0.28), 0 8px 24px -6px rgba(0, 0, 0, 0.12)',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden'
              }}
            >
              {/* Pinned Fixed Header */}
              <div style={{
                flexShrink: 0,
                padding: '1.2rem 1.5rem',
                borderBottom: '1px solid var(--border-light)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: 'var(--bg-card)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                  <div className="catavor-public-modal-icon" style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--status-closed-bg, rgba(220, 38, 38, 0.10))',
                    border: '1px solid var(--status-closed-border, rgba(220, 38, 38, 0.28))',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--status-closed-text, #991b1b)',
                    flexShrink: 0
                  }}>
                    <ShieldAlert size={20} />
                  </div>
                  <div>
                    <h3 id="catavor-report-modal-title" style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.01em' }}>
                      {reportModalData.type === 'store' ? 'Laporkan Profil Katalog' : 'Laporkan Item Katalog'}
                    </h3>
                    <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0.15rem 0 0 0' }}>
                      Pilih alasan pelanggaran yang paling relevan untuk ditinjau Tim Kepatuhan
                    </p>
                  </div>
                </div>

                <button 
                  type="button" 
                  className="catavor-public-modal-control"
                  aria-label="Tutup dialog laporan"
                  disabled={isSubmittingReport}
                  onClick={() => {
                    if (isSubmittingReport) return;
                    setReportModalData(null);
                    setReportFormError(null);
                  }}
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-light)',
                    background: 'var(--bg-card-hover)',
                    color: 'var(--text-secondary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.color = 'var(--text-primary)';
                    e.currentTarget.style.borderColor = 'var(--border-focus)';
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.color = 'var(--text-secondary)';
                    e.currentTarget.style.borderColor = 'var(--border-light)';
                  }}
                  title="Tutup Modal"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Scrollable Body */}
              <div 
                className="modal-content-scroll"
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  padding: '1.25rem 1.5rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1.25rem'
                }}
              >
                {/* Target Entity Summary Card */}
                <div className="catavor-public-modal-card" style={{
                  padding: '0.75rem 0.95rem',
                  backgroundColor: 'var(--bg-card-hover)',
                  borderRadius: '10px',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem'
                }}>
                  {reportModalData.type === 'item' ? (
                    <div className="catavor-public-modal-icon" style={{
                      width: '42px',
                      height: '42px',
                      borderRadius: '8px',
                      overflow: 'hidden',
                      backgroundColor: 'var(--bg-card)',
                      border: '1px solid var(--border-light)',
                      flexShrink: 0
                    }}>
                      <img 
                        src={reportModalData.item?.image_url || '/placeholder.png'} 
                        alt={reportModalData.item?.name || ''} 
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    </div>
                  ) : (
                    <div className="catavor-public-modal-icon" style={{
                      width: '42px',
                      height: '42px',
                      borderRadius: '8px',
                      backgroundColor: 'var(--primary-glow)',
                      border: '1px solid var(--border-hover)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--primary-strong, var(--primary))',
                      flexShrink: 0
                    }}>
                      <Store size={20} />
                    </div>
                  )}

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.15rem' }}>
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.03em',
                        padding: '1px 7px',
                        borderRadius: '4px',
                        backgroundColor: 'var(--status-closed-bg, rgba(220, 38, 38, 0.10))',
                        color: 'var(--status-closed-text, #991b1b)'
                      }}>
                        <SectorIcon size={11} />
                        <span>{sectorInfo.label}</span>
                      </span>
                      {reportModalData.item?.class && (
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                          • {reportModalData.item.class}
                        </span>
                      )}
                    </div>
                    <div style={{
                      fontSize: '0.88rem',
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}>
                      {targetTitle}
                    </div>
                  </div>
                </div>

                {/* Section: Alasan Pelaporan */}
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.55rem' }}>
                    <span style={{
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em'
                    }}>
                      Alasan Pelaporan *
                    </span>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                      Disesuaikan untuk {sectorInfo.label}
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    {reasonList.map((reason) => {
                      const isSelected = reportReason === reason.id;
                      return (
                        <div
                          key={reason.id}
                          role="radio"
                          aria-checked={isSelected}
                          tabIndex={0}
                          className="catavor-public-modal-control"
                          onClick={() => setReportReason(reason.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setReportReason(reason.id);
                            }
                          }}
                          style={{
                            padding: '0.75rem 0.95rem',
                            borderRadius: '10px',
                            border: isSelected ? '1.5px solid var(--status-closed-border, #b91c1c)' : '1px solid var(--border-light)',
                            backgroundColor: isSelected ? 'var(--status-closed-bg, rgba(220, 38, 38, 0.10))' : 'var(--bg-card)',
                            display: 'flex',
                            alignItems: 'flex-start',
                            justifyContent: 'space-between',
                            gap: '0.85rem',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                            boxShadow: isSelected ? '0 2px 8px rgba(185, 28, 28, 0.12)' : 'none'
                          }}
                          onMouseEnter={e => {
                            if (!isSelected) {
                              e.currentTarget.style.borderColor = 'var(--status-closed-border, rgba(220, 38, 38, 0.35))';
                              e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)';
                            }
                          }}
                          onMouseLeave={e => {
                            if (!isSelected) {
                              e.currentTarget.style.borderColor = 'var(--border-light)';
                              e.currentTarget.style.backgroundColor = 'var(--bg-card)';
                            }
                          }}
                        >
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{
                              fontSize: '0.84rem',
                              fontWeight: 600,
                              color: isSelected ? 'var(--status-closed-text, #991b1b)' : 'var(--text-primary)',
                              lineHeight: 1.35
                            }}>
                              {reason.title}
                            </div>
                            <div style={{
                              fontSize: '0.73rem',
                              color: 'var(--text-secondary)',
                              marginTop: '0.2rem',
                              lineHeight: 1.35
                            }}>
                              {reason.desc}
                            </div>
                          </div>

                          <div style={{
                            width: '18px',
                            height: '18px',
                            borderRadius: '50%',
                            border: isSelected ? 'none' : '1.5px solid var(--border-focus)',
                            backgroundColor: isSelected ? '#b91c1c' : 'transparent',
                            color: '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            marginTop: '2px',
                            transition: 'all 0.15s ease'
                          }}>
                            {isSelected && <Check size={11} strokeWidth={3.5} color="#ffffff" />}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Section: Keterangan Tambahan */}
                <div>
                  <label htmlFor="desktop-report-notes" style={{
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    display: 'block',
                    marginBottom: '0.45rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em'
                  }}>
                    Keterangan Tambahan (Opsional)
                  </label>
                  <textarea
                    id="desktop-report-notes"
                    className="catavor-public-modal-control"
                    placeholder="Jelaskan rincian atau bukti pelanggaran yang Anda temukan untuk mempermudah investigasi..."
                    value={reportNotes}
                    maxLength={MAX_REPORT_NOTES_LENGTH}
                    onChange={(e) => {
                      setReportNotes(e.target.value);
                      if (reportFormError) setReportFormError(null);
                    }}
                    rows={3}
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      borderRadius: '8px',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-deep, var(--bg-card))',
                      color: 'var(--text-primary)',
                      resize: 'none',
                      fontSize: '0.82rem',
                      fontFamily: 'inherit',
                      outline: 'none',
                      transition: 'border-color 0.15s ease'
                    }}
                    onFocus={e => e.currentTarget.style.borderColor = 'var(--primary)'}
                    onBlur={e => e.currentTarget.style.borderColor = 'var(--border-light)'}
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.3rem', fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                    {reportNotes.length}/{MAX_REPORT_NOTES_LENGTH} karakter
                  </div>
                </div>

                {/* Section: Email Pelapor */}
                <div>
                  <label htmlFor="desktop-report-email" style={{
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    display: 'block',
                    marginBottom: '0.45rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em'
                  }}>
                    Email Pelapor (Opsional)
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      id="desktop-report-email"
                      type="email"
                      className="catavor-public-modal-control"
                      placeholder="email@anda.com"
                      value={reportEmail}
                      maxLength={MAX_REPORT_EMAIL_LENGTH}
                      onChange={(e) => {
                        setReportEmail(e.target.value);
                        if (reportFormError) setReportFormError(null);
                      }}
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.75rem 0.65rem 2.2rem',
                        borderRadius: '8px',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-deep, var(--bg-card))',
                        color: 'var(--text-primary)',
                        fontSize: '0.82rem',
                        fontFamily: 'inherit',
                        outline: 'none',
                        transition: 'border-color 0.15s ease'
                      }}
                      onFocus={e => e.currentTarget.style.borderColor = 'var(--primary)'}
                      onBlur={e => e.currentTarget.style.borderColor = 'var(--border-light)'}
                    />
                    <Mail size={15} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  </div>
                  <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', margin: '0.35rem 0 0 0' }}>
                    Digunakan tim kepatuhan untuk mengirimkan notifikasi status tindak lanjut penanganan laporan.
                  </p>
                </div>

                {reportFormError && (
                  <div
                    role="alert"
                    className="catavor-public-modal-control"
                    style={{
                      padding: '0.7rem 0.85rem',
                      borderRadius: '8px',
                      backgroundColor: 'var(--status-closed-bg, rgba(220, 38, 38, 0.10))',
                      border: '1px solid var(--status-closed-border, rgba(220, 38, 38, 0.28))',
                      color: 'var(--status-closed-text, #991b1b)',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      lineHeight: 1.4
                    }}
                  >
                    {reportFormError}
                  </div>
                )}
              </div>

              {/* Pinned Sticky Footer */}
              <div style={{
                flexShrink: 0,
                padding: '1rem 1.5rem',
                borderTop: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-card)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                  <ShieldCheck size={14} style={{ color: 'var(--status-open-text, #065f46)', flexShrink: 0 }} />
                  <span>Laporan dijamin kerahasiaannya dan ditinjau secara objektif oleh Tim Kepatuhan.</span>
                </div>

                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button
                    type="button"
                    className="catavor-public-modal-control"
                    onClick={() => {
                      setReportModalData(null);
                      setReportFormError(null);
                    }}
                    disabled={isSubmittingReport}
                    style={{
                      flex: 1,
                      height: '42px',
                      padding: '0 1rem',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      borderRadius: '8px',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-card-hover)',
                      color: 'var(--text-primary)',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                    onMouseEnter={e => {
                      e.currentTarget.style.backgroundColor = 'var(--bg-deep)';
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)';
                    }}
                  >
                    Batal
                  </button>

                  <button
                    type="button"
                    className="catavor-public-modal-control"
                    disabled={isSubmittingReport}
                    onClick={async () => {
                      const currentReasonObj = reasonList.find(r => r.id === reportReason);
                      const reasonLabel = currentReasonObj ? currentReasonObj.title : 'Pelanggaran Ketentuan';

                      setReportFormError(null);
                      setIsSubmittingReport(true);
                      try {
                        const result = await submitPublicReport({
                          apiBase: API_BASE,
                          targetTitle,
                          payload: {
                            target_type: reportModalData.type === 'store' ? 'catalog' : 'item',
                            store_id: (settings as any).id || 0,
                            store_slug: storeSlug || '',
                            store_title: settings.store_title || 'Katalog Digital',
                            product_id: reportModalData.type === 'item' ? reportModalData.item?.id : null,
                            fauna_id: reportModalData.type === 'item' ? reportModalData.item?.id : null,
                            item_name: reportModalData.type === 'item' ? reportModalData.item?.name : null,
                            reason_category: reportReason,
                            reason_label: reasonLabel,
                            description: reportNotes,
                            reporter_email: reportEmail
                          }
                        });
                        if (result.ok) {
                          setReportModalData(null);
                          setReportNotes('');
                          setReportEmail(resolveLoggedInReporterEmail());
                          setReportFormError(null);
                          showToast(result.message, result.duplicate ? 'info' : 'success');
                        } else {
                          setReportFormError(result.message);
                          showToast(result.message, 'error');
                        }
                      } finally {
                        setIsSubmittingReport(false);
                      }
                    }}
                    style={{
                      flex: 2,
                      height: '42px',
                      padding: '0 1.25rem',
                      fontSize: '0.86rem',
                      fontWeight: 700,
                      borderRadius: '8px',
                      backgroundColor: '#b91c1c',
                      color: '#ffffff',
                      border: 'none',
                      boxShadow: '0 2px 10px rgba(185, 28, 28, 0.28)',
                      cursor: isSubmittingReport ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      transition: 'all 0.15s ease',
                      opacity: isSubmittingReport ? 0.7 : 1
                    }}
                    onMouseEnter={e => {
                      if (!isSubmittingReport) e.currentTarget.style.backgroundColor = '#991b1b';
                    }}
                    onMouseLeave={e => {
                      if (!isSubmittingReport) e.currentTarget.style.backgroundColor = '#b91c1c';
                    }}
                  >
                    {isSubmittingReport ? (
                      <>
                        <Loader size={16} className="animate-spin" />
                        <span>Mengirim Laporan...</span>
                      </>
                    ) : (
                      <>
                        <Send size={15} />
                        <span>Kirim Laporan</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
{showRekberExplainerModal && (
        <div 
          style={{ 
            position: 'fixed', 
            top: 0, 
            left: 0, 
            width: '100vw', 
            height: '100vh', 
            backgroundColor: 'rgba(0, 0, 0, 0.75)', 
            backdropFilter: 'blur(8px)', 
            WebkitBackdropFilter: 'blur(8px)',
            zIndex: 120000, 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            padding: '1.5rem' 
          }} 
          onClick={() => setShowRekberExplainerModal(false)}
        >
          <div 
            data-rekber-modal="true"
            role="dialog"
            aria-modal="true"
            aria-labelledby="catavor-rekber-modal-title"
            className="glass-panel animate-scale-up catavor-public-modal" 
            style={{ 
              width: '100%', 
              maxWidth: '580px', 
              maxHeight: '88vh',
              display: 'flex',
              flexDirection: 'column',
              borderRadius: '1rem', 
              border: '1px solid var(--border-light)', 
              backgroundColor: 'var(--bg-card)', 
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.45)',
              overflow: 'hidden'
            }} 
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header (Fixed / Non-scrolling) */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '1.15rem 1.5rem',
              borderBottom: '1px solid var(--border-light)',
              backgroundColor: 'var(--bg-card)',
              flexShrink: 0
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div className="catavor-public-modal-icon" style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--primary-glow)',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--primary-strong, var(--primary))',
                  flexShrink: 0
                }}>
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h3 id="catavor-rekber-modal-title" style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.01em' }}>
                    Mengenal Layanan Rekber Syariah
                  </h3>
                  <p style={{ fontSize: '0.74rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 600, margin: '0.15rem 0 0 0' }}>
                    Transparan • Amanah • Bebas Riba ({getCleanDomain(platformSettings.rekber_website_url)})
                  </p>
                </div>
              </div>

              <button
                type="button"
                className="catavor-public-modal-control"
                aria-label="Tutup dialog Rekber Syariah"
                onClick={() => setShowRekberExplainerModal(false)}
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-card-hover)',
                  color: 'var(--text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.color = 'var(--text-primary)';
                  e.currentTarget.style.backgroundColor = 'var(--bg-deep)';
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.color = 'var(--text-secondary)';
                  e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)';
                }}
                title="Tutup Modal"
              >
                <X size={16} />
              </button>
            </div>

            {/* Scrollable Content Body */}
            <div 
              style={{ 
                flex: 1,
                overflowY: 'auto',
                padding: '1.25rem 1.5rem',
                display: 'flex', 
                flexDirection: 'column', 
                gap: '1rem', 
                color: 'var(--text-secondary)', 
                fontSize: '0.84rem', 
                lineHeight: 1.55 
              }}
            >
              {/* Intro Box */}
              <div className="catavor-public-modal-card" style={{
                padding: '0.85rem 1rem',
                borderRadius: '0.65rem',
                backgroundColor: 'var(--bg-card-hover)',
                border: '1px solid var(--border-light)'
              }}>
                <p style={{ margin: 0, color: 'var(--text-primary)', fontSize: '0.82rem', lineHeight: 1.5 }}>
                  <strong>Rekening Bersama (Rekber) Syariah</strong> adalah pihak penengah amanah (<em>Escrow Syariah</em>) yang bertugas memegang dana transaksi pembeli secara aman sampai barang/jasa diterima dan diverifikasi sesuai pesanan sebelum diteruskan ke penjual.
                </p>
              </div>

              {/* 4 Keunggulan Utama */}
              <div>
                <h4 style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.03em', margin: '0 0 0.55rem 0' }}>
                  Mengapa Menggunakan Rekber Syariah?
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.65rem' }}>
                  <div className="catavor-public-modal-card" style={{ padding: '0.75rem', borderRadius: '0.6rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700, fontSize: '0.8rem', marginBottom: '0.25rem' }}>
                      <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
                      <span>100% Anti-Penipuan</span>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.73rem', lineHeight: 1.4, color: 'var(--text-secondary)' }}>
                      Uang tidak akan diteruskan ke penjual sebelum pembeli memastikan barang diterima sesuai deskripsi.
                    </p>
                  </div>

                  <div className="catavor-public-modal-card" style={{ padding: '0.75rem', borderRadius: '0.6rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700, fontSize: '0.8rem', marginBottom: '0.25rem' }}>
                      <Shield size={15} style={{ flexShrink: 0 }} />
                      <span>Aman untuk Penjual</span>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.73rem', lineHeight: 1.4, color: 'var(--text-secondary)' }}>
                      Penjual mendapatkan kepastian dana telah disetor pembeli sebelum mengirimkan barang / memulai jasa.
                    </p>
                  </div>

                  <div className="catavor-public-modal-card" style={{ padding: '0.75rem', borderRadius: '0.6rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700, fontSize: '0.8rem', marginBottom: '0.25rem' }}>
                      <Scale size={15} style={{ flexShrink: 0 }} />
                      <span>Prinsip Muamalah</span>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.73rem', lineHeight: 1.4, color: 'var(--text-secondary)' }}>
                      Bebas riba dan spekulasi (<em>gharar</em>), berlandaskan akad amanah yang adil (<em>an taradhin</em>).
                    </p>
                  </div>

                  <div className="catavor-public-modal-card" style={{ padding: '0.75rem', borderRadius: '0.6rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700, fontSize: '0.8rem', marginBottom: '0.25rem' }}>
                      <MessageCircle size={15} style={{ flexShrink: 0 }} />
                      <span>Grup WA Resmi</span>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.73rem', lineHeight: 1.4, color: 'var(--text-secondary)' }}>
                      Koordinasi transaksi dipandu langsung oleh admin Rekber resmi via grup WhatsApp khusus.
                    </p>
                  </div>
                </div>
              </div>

              {/* 5 Langkah Alur Transaksi */}
              <div className="catavor-public-modal-card" style={{ padding: '0.85rem 1rem', borderRadius: '0.65rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)' }}>
                <h4 style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.5rem 0' }}>
                  Alur Transaksi 5 Langkah:
                </h4>
                <ol style={{ margin: 0, paddingLeft: '1.15rem', fontSize: '0.76rem', display: 'flex', flexDirection: 'column', gap: '0.45rem', color: 'var(--text-secondary)' }}>
                  <li><strong style={{ color: 'var(--text-primary)' }}>Hubungi Penjual:</strong> Pembeli mengontak WhatsApp penjual dengan format pesan resmi permohonan transaksi via Rekber Syariah.</li>
                  <li><strong style={{ color: 'var(--text-primary)' }}>Pendaftaran Transaksi:</strong> Penjual / Pembeli mendaftarkan detail transaksi ke website {getCleanDomain(platformSettings.rekber_website_url)} atau langsung menghubungi admin resmi Rekber Syariah.</li>
                  <li><strong style={{ color: 'var(--text-primary)' }}>Pembuatan Grup WA Resmi:</strong> Admin Rekber Syariah membuat grup WhatsApp khusus yang beranggotakan Admin Rekber, Pembeli, dan Penjual untuk memandu transaksi.</li>
                  <li><strong style={{ color: 'var(--text-primary)' }}>Penyetoran Dana &amp; Pengiriman:</strong> Pembeli menyetorkan dana aman ke Rekening Bersama Syariah, lalu penjual mengirimkan barang / memulai jasa.</li>
                  <li><strong style={{ color: 'var(--text-primary)' }}>Verifikasi &amp; Pencairan Dana:</strong> Barang diterima dan diperiksa pembeli. Setelah sesuai kesepakatan, dana di Rekber Syariah langsung dicairkan ke rekening penjual.</li>
                </ol>
              </div>
            </div>

            {/* Modal Sticky Footer */}
            <div style={{
              padding: '0.85rem 1.5rem',
              borderTop: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: 'var(--bg-card)',
              flexShrink: 0
            }}>
              {(() => {
                const rekberSec = checkUrlSecurity(platformSettings.rekber_website_url || 'https://rekbersyariah.com');
                const safeRekberHref = rekberSec.isSafe && rekberSec.sanitizedUrl !== '#' ? rekberSec.sanitizedUrl : 'https://rekbersyariah.com';
                return (
                  <a 
                    href={safeRekberHref}
                    target="_blank" 
                    rel="noopener noreferrer"
                    onClick={(e) => handleSafeExternalRedirect(safeRekberHref, e)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      fontSize: '0.78rem',
                      color: 'var(--primary-strong, var(--primary))',
                      fontWeight: 600,
                      textDecoration: 'none'
                    }}
                  >
                    <span>Kunjungi {getCleanDomain(platformSettings.rekber_website_url)}</span>
                    <ExternalLink size={13} />
                  </a>
                );
              })()}

              <button 
                type="button" 
                className="btn-primary catavor-public-modal-control"
                onClick={() => setShowRekberExplainerModal(false)} 
                style={{ padding: '0.5rem 1.4rem', borderRadius: '0.5rem', fontSize: '0.84rem', fontWeight: 700, cursor: 'pointer' }}
              >
                Saya Paham
              </button>
            </div>
          </div>
        </div>
      )}
</>
  );
};
