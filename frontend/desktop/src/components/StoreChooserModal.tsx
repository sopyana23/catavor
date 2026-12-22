import React, { useEffect, useRef, useState } from 'react';
import { useMerchantAdminTheme } from '../../../shared/theme/merchantAdminTheme';
import { getStoreChooserAdminTheme } from '../../../shared/theme/storeChooserTheme';
import {
  MerchantBannedExplanationModal,
  type BannedStoreSummary,
} from '../../../shared/compliance/MerchantComplianceComponents';
import { 
  Ban,
  Layers, 
  ShieldAlert, 
  AlertTriangle, 
  ArrowRight, 
  Plus, 
  ArrowLeft,
  LogOut,
  Store,
  RefreshCw,
  Search,
  Info,
  Lock
} from 'lucide-react';

export interface CatalogStoreItem {
  id: number;
  slug: string;
  store_title: string;
  store_slogan?: string;
  store_theme?: string;
  store_logo_url?: string;
  plan?: string;
  payment_status?: string;
  whatsapp_number?: string;
  item_count?: number;
  dormancy_status?: string;
  is_suspended?: boolean;
  suspension_reason?: string;
  is_blacklisted?: boolean;
  last_activity_at?: string;
  created_at?: string;
}

interface StoreChooserModalProps {
  isOpen: boolean;
  onClose?: () => void;
  user: {
    name?: string;
    email?: string;
  } | null;
  stores: CatalogStoreItem[];
  bannedStores?: BannedStoreSummary[];
  canCreateStore?: boolean;
  activeSlug?: string | null;
  complianceAlert?: {
    type: 'banned' | 'suspended' | 'info' | 'deleted' | 'not_found';
    message: string;
    bannedSlug?: string;
    deletedSlug?: string;
    title?: string;
  } | null;
  onSelectStore: (store: CatalogStoreItem) => void;
  onCreateNewStore: () => void;
  onLogout?: () => void;
  switchingSlug?: string | null;
  isFirstTimeLogin?: boolean;
  activeTheme?: string;
  loading?: boolean;
  /** In-modal drill-down: show create store form as Pane 1 inside the same modal container. */
  isCreateStoreOpen?: boolean;
  createStoreContent?: React.ReactNode;
  onCancelCreateStore?: () => void;
  createStoreLoading?: boolean;
  createStoreTitleId?: string;
}

export const StoreChooserModal: React.FC<StoreChooserModalProps> = ({
  isOpen,
  onClose,
  user,
  stores,
  bannedStores = [],
  canCreateStore = true,
  activeSlug,
  complianceAlert,
  onSelectStore,
  onCreateNewStore,
  onLogout,
  switchingSlug,
  isFirstTimeLogin = false,
  activeTheme,
  loading = false,
  isCreateStoreOpen = false,
  createStoreContent,
  onCancelCreateStore,
  createStoreLoading = false,
  createStoreTitleId,
}) => {
  const [hoveredStoreId, setHoveredStoreId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBannedStore, setSelectedBannedStore] = useState<BannedStoreSummary | null>(null);
  const { adminDataTheme } = useMerchantAdminTheme(false);
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  const [prevCreateOpen, setPrevCreateOpen] = useState(isCreateStoreOpen);
  const [isCreatePaneVisible, setIsCreatePaneVisible] = useState(false);
  const [isExitingCreate, setIsExitingCreate] = useState(false);
  const [chooserHeightPx, setChooserHeightPx] = useState<number | null>(null);
  const [animatedHeightPx, setAnimatedHeightPx] = useState<number | null>(null);

  if (prevIsOpen !== isOpen) {
    setPrevIsOpen(isOpen);
    if (!isOpen) {
      setIsCreatePaneVisible(false);
      setIsExitingCreate(false);
      setAnimatedHeightPx(null);
      setChooserHeightPx(null);
    } else if (!isCreateStoreOpen) {
      setIsCreatePaneVisible(false);
      setIsExitingCreate(false);
      setAnimatedHeightPx(null);
    }
  }

  if (prevCreateOpen !== isCreateStoreOpen) {
    setPrevCreateOpen(isCreateStoreOpen);
    if (isCreateStoreOpen) {
      setIsExitingCreate(false);
    } else if (isOpen && isCreatePaneVisible) {
      setIsExitingCreate(true);
      setIsCreatePaneVisible(false);
      if (chooserHeightPx !== null) {
        setAnimatedHeightPx(chooserHeightPx);
      }
    }
  }

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const enterRaf1Ref = useRef<number | null>(null);
  const enterRaf2Ref = useRef<number | null>(null);
  const exitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (enterRaf1Ref.current !== null) { window.cancelAnimationFrame(enterRaf1Ref.current); enterRaf1Ref.current = null; }
    if (enterRaf2Ref.current !== null) { window.cancelAnimationFrame(enterRaf2Ref.current); enterRaf2Ref.current = null; }
    if (exitTimerRef.current !== null) { window.clearTimeout(exitTimerRef.current); exitTimerRef.current = null; }

    if (isOpen && isCreateStoreOpen) {
      const targetH = Math.round(Math.min(window.innerHeight * 0.9, 720));
      enterRaf1Ref.current = window.requestAnimationFrame(() => {
        enterRaf1Ref.current = null;
        enterRaf2Ref.current = window.requestAnimationFrame(() => {
          enterRaf2Ref.current = null;
          setIsCreatePaneVisible(true);
          setAnimatedHeightPx(targetH);
        });
      });
    } else if (isExitingCreate) {
      exitTimerRef.current = window.setTimeout(() => {
        setIsExitingCreate(false);
        setAnimatedHeightPx(null);
        exitTimerRef.current = null;
      }, 310);
    }

    return () => {
      if (enterRaf1Ref.current !== null) { window.cancelAnimationFrame(enterRaf1Ref.current); enterRaf1Ref.current = null; }
      if (enterRaf2Ref.current !== null) { window.cancelAnimationFrame(enterRaf2Ref.current); enterRaf2Ref.current = null; }
      if (exitTimerRef.current !== null) { window.clearTimeout(exitTimerRef.current); exitTimerRef.current = null; }
    };
  }, [isOpen, isCreateStoreOpen, isExitingCreate]);

  if (!isOpen) return null;

  const isFreshLogin = Boolean(isFirstTimeLogin || complianceAlert || !activeSlug);
  const effectiveActiveSlug = isFreshLogin ? null : activeSlug;
  const shouldRenderCreatePane = Boolean(createStoreContent && (isCreateStoreOpen || isExitingCreate));
  const isShowingCreatePane = Boolean(createStoreContent && isCreateStoreOpen && isCreatePaneVisible);

  // Always lock Store Chooser to Merchant Admin Light/Dark default (never public storefront themes).
  const resolvedAdminInput =
    activeTheme === 'admin-light' || activeTheme === 'admin-dark'
      ? activeTheme
      : adminDataTheme;
  const theme = getStoreChooserAdminTheme(resolvedAdminInput);

  const filteredStores = stores.filter((st) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (st.store_title && st.store_title.toLowerCase().includes(q)) ||
           (st.slug && st.slug.toLowerCase().includes(q));
  }).sort((a, b) => {
    if (!effectiveActiveSlug) return 0;
    const aIsActive = a.slug?.toLowerCase() === effectiveActiveSlug.toLowerCase();
    const bIsActive = b.slug?.toLowerCase() === effectiveActiveSlug.toLowerCase();
    if (aIsActive && !bIsActive) return -1;
    if (!aIsActive && bIsActive) return 1;
    return 0;
  });

  const filteredBannedStores = (bannedStores || []).filter((bs) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (bs.store_title && bs.store_title.toLowerCase().includes(q)) ||
      (bs.slug && bs.slug.toLowerCase().includes(q)) ||
      (bs.case_number && bs.case_number.toLowerCase().includes(q))
    );
  });

  const effectiveCanCreateStore = canCreateStore !== false && bannedStores.length === 0;

  return (
    <div 
      data-store-chooser-theme={theme.themeId}
      data-theme={theme.themeId}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        if (isCreateStoreOpen) {
          if (!createStoreLoading && onCancelCreateStore) onCancelCreateStore();
          return;
        }
        if (effectiveActiveSlug && onClose) {
          onClose();
        }
      }}
      style={{
        ...(theme.cssVars as React.CSSProperties),
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        backgroundColor: theme.isLight ? 'rgba(15, 23, 42, 0.45)' : 'rgba(5, 10, 24, 0.88)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem',
        fontFamily: theme.fontFamily,
        animation: 'fadeIn 0.25s ease-out'
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={isShowingCreatePane && createStoreTitleId ? createStoreTitleId : undefined}
        aria-label={isShowingCreatePane && createStoreTitleId ? undefined : 'Pilih Katalog Toko'}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: isShowingCreatePane ? '580px' : '820px',
          height: animatedHeightPx !== null
            ? `${animatedHeightPx}px`
            : shouldRenderCreatePane
              ? 'min(90vh, 720px)'
              : undefined,
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: '1.5rem',
          border: `1px solid ${theme.borderLight}`,
          backgroundColor: theme.bgCard,
          boxShadow: theme.isLight 
            ? '0 25px 70px rgba(0, 0, 0, 0.12), 0 0 40px rgba(37, 99, 235, 0.08)' 
            : `0 25px 70px rgba(0, 0, 0, 0.6), 0 0 50px ${theme.primaryGlow}`,
          overflow: 'hidden',
          transition: 'height 0.28s cubic-bezier(0.16, 1, 0.3, 1), max-width 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'stretch',
            width: '200%',
            flex: 1,
            minHeight: 0,
            transform: isShowingCreatePane ? 'translateX(-50%)' : 'translateX(0%)',
            transition: 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          {/* Pane 0: Store Chooser */}
          <div
            aria-hidden={isShowingCreatePane}
            {...(isShowingCreatePane ? ({ inert: '' } as any) : {})}
            style={{
              width: '50%',
              flex: '0 0 50%',
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
        {/* Top Header Bar */}
        <div 
          style={{
            padding: '1.15rem 1.75rem',
            borderBottom: `1px solid ${theme.borderLight}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            backgroundColor: theme.headerBg,
            flexShrink: 0
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            {effectiveActiveSlug ? (
              <button
                type="button"
                onClick={onClose}
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '50%',
                  backgroundColor: theme.userCardBg,
                  border: `1px solid ${theme.borderHover}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: theme.primary,
                  cursor: 'pointer',
                  transition: 'all 0.18s ease'
                }}
                title="Kembali ke Dashboard"
                aria-label="Kembali ke Dashboard"
              >
                <ArrowLeft size={20} />
              </button>
            ) : (
              <div 
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '12px',
                  backgroundColor: '#1d4ed8',
                  backgroundImage: theme.headerGradient,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                  boxShadow: `0 4px 14px ${theme.primaryGlow}`
                }}
              >
                <Layers size={22} />
              </div>
            )}
            <div>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, color: theme.textPrimary, letterSpacing: '-0.01em' }}>
                Pusat Pengelolaan Katalog
              </h2>
              <span style={{ fontSize: '0.76rem', color: theme.textMuted }}>
                Multi-Tenant Workspace Hub Catavor
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.86rem', fontWeight: 800, color: theme.textPrimary }}>
                {user?.name || 'Pengelola'}
              </div>
              <div style={{ fontSize: '0.74rem', color: theme.textMuted }}>
                {user?.email || '-'}
              </div>
            </div>

            {/* Tombol Header Kanan: Selalu Tampilkan Logout Sesi Akun yang Elegan */}
            <button
              type="button"
              onClick={onLogout}
              style={{
                padding: '0.5rem 0.95rem',
                borderRadius: '0.65rem',
                fontSize: '0.78rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                cursor: 'pointer',
                backgroundColor: theme.isLight ? 'rgba(239, 68, 68, 0.08)' : 'rgba(239, 68, 68, 0.14)',
                color: theme.isLight ? '#b91c1c' : '#fca5a5',
                border: '1px solid rgba(239, 68, 68, 0.28)',
                transition: 'all 0.18s ease'
              }}
              title="Keluar Sesi Akun"
            >
              <LogOut size={14} />
              <span>Keluar</span>
            </button>
          </div>
        </div>

        {/* Scrollable Modal Body */}
        <div 
          className="catavor-modal-scroll"
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            padding: '1.5rem 1.75rem 1.5rem 2rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.25rem',
            backgroundColor: theme.bgDeep,
          }}
        >
          {/* Contextual Notice Banner (Compliance / Deleted Catalog / Not Found Recovery) */}
          {(() => {
            if (!complianceAlert) return null;
            const bSlug = complianceAlert.deletedSlug || complianceAlert.bannedSlug;
            const RESERVED = [
              'api', 'sanctum', 'desktop', 'mobile', 'tablet', 'assets', 'login', 'forgot-password', 'reset-password', 'register', 'checkout', 'admin',
              'catavor', 'catafor', 'katavor', 'katafor', 'platform', 'system', 'ops', 'dashboard',
              'terms', 'privacy', 'acceptable_use', 'acceptable-use', 'syarat-ketentuan', 'kebijakan-privasi',
              'ketentuan-penggunaan', 'policies', 'kebijakan', 'legal', 'prohibited', 'barang-terlarang',
              'ketentuan-langganan', 'transactions', 'pedoman-transaksi', 'moderation', 'standar-moderasi',
              'explore', 'directory', 'settings', 'notifications', 'articles', 'subscription', 'langganan',
              'help', 'bantuan', 'support', 'catalogs', 'select-catalog', 'stores'
            ];
            if (bSlug && RESERVED.includes(bSlug.toLowerCase())) return null;
            
            const targetStore = stores.find(s => s.slug?.toLowerCase() === bSlug?.toLowerCase());
            const displayTitle = targetStore?.store_title ? `'${targetStore.store_title}' (@${bSlug})` : (bSlug ? `'${bSlug}'` : 'katalog Anda');
            const alertMessage = complianceAlert.message.includes("'catalogs'") 
              ? complianceAlert.message.replace("'catalogs'", displayTitle)
              : complianceAlert.message;
            const isInformational = complianceAlert.type === 'deleted' || complianceAlert.type === 'not_found' || complianceAlert.type === 'info';
            const headingText = complianceAlert.type === 'deleted'
              ? 'Profil Katalog Telah Dihapus'
              : complianceAlert.type === 'not_found'
                ? 'Pilih Profil Katalog Aktif'
                : complianceAlert.type === 'info'
                  ? 'Informasi Profil Katalog'
                  : 'Pemberitahuan Kepatuhan Platform';

            return (
              <div 
                role="status"
                aria-live="polite"
                style={{
                  padding: '1.15rem 1.35rem',
                  borderRadius: '1rem',
                  background: isInformational
                    ? (theme.isLight ? 'rgba(37, 99, 235, 0.08)' : 'rgba(59, 130, 246, 0.14)')
                    : complianceAlert.type === 'banned' 
                      ? 'linear-gradient(135deg, rgba(239, 68, 68, 0.14) 0%, rgba(185, 28, 28, 0.08) 100%)' 
                      : 'linear-gradient(135deg, rgba(245, 158, 11, 0.14) 0%, rgba(180, 83, 9, 0.08) 100%)',
                  border: isInformational
                    ? '1px solid rgba(59, 130, 246, 0.35)'
                    : complianceAlert.type === 'banned' 
                      ? '1px solid rgba(239, 68, 68, 0.4)' 
                      : '1px solid rgba(245, 158, 11, 0.4)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '1rem',
                  boxShadow: '0 4px 16px rgba(0, 0, 0, 0.08)'
                }}
              >
                <div 
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '50%',
                    backgroundColor: isInformational
                      ? 'rgba(59, 130, 246, 0.18)'
                      : complianceAlert.type === 'banned' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(245, 158, 11, 0.2)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: isInformational
                      ? 'var(--primary-strong, #1d4ed8)'
                      : complianceAlert.type === 'banned'
                        ? 'var(--status-danger-text, var(--status-closed-text, #b91c1c))'
                        : 'var(--status-warning-text, #92400e)',
                    flexShrink: 0
                  }}
                >
                  {isInformational ? <Info size={20} strokeWidth={1.75} /> : <ShieldAlert size={22} />}
                </div>
                <div style={{ flex: 1 }}>
                  <h4 
                    style={{ 
                      margin: '0 0 0.35rem 0', 
                      fontSize: '0.88rem', 
                      fontWeight: 800, 
                      letterSpacing: '0.02em',
                      textTransform: 'uppercase',
                      color: isInformational
                        ? 'var(--primary-strong, #1d4ed8)'
                        : complianceAlert.type === 'banned'
                          ? 'var(--status-danger-text, var(--status-closed-text, #b91c1c))'
                          : 'var(--status-warning-text, #92400e)'
                    }}
                  >
                    {headingText}
                  </h4>
                  <p style={{ margin: 0, fontSize: '0.82rem', color: theme.textSecondary, lineHeight: 1.5 }}>
                    {alertMessage}
                  </p>
                  {complianceAlert.type === 'banned' && (() => {
                    const matched = (bannedStores || []).find(
                      (b) => complianceAlert.bannedSlug && String(b.slug || '').toLowerCase() === String(complianceAlert.bannedSlug).toLowerCase()
                    ) || (bannedStores || [])[0];
                    if (!matched) return null;
                    return (
                      <button
                        type="button"
                        onClick={() => setSelectedBannedStore(matched)}
                        style={{
                          marginTop: '0.6rem',
                          minHeight: '38px',
                          padding: '0.45rem 0.9rem',
                          borderRadius: '0.6rem',
                          border: '1px solid rgba(225, 29, 72, 0.42)',
                          backgroundColor: theme.isLight ? '#ffffff' : 'rgba(225, 29, 72, 0.16)',
                          color: theme.isLight ? '#b91c1c' : '#fda4af',
                          fontSize: '0.78rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        Lihat Penjelasan Keputusan &amp; Jalur Keberatan
                      </button>
                    );
                  })()}
                </div>
              </div>
            );
          })()}

          {/* Section Heading & Search Filter */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 800, color: theme.textPrimary, margin: 0 }}>
                Pilih Profil Katalog
              </h3>
              <p style={{ fontSize: '0.8rem', color: theme.textMuted, margin: '0.2rem 0 0' }}>
                Anda memiliki {stores.length} profil katalog aktif{bannedStores.length > 0 ? ` dan ${bannedStores.length} katalog diblokir permanen` : ''}.
              </p>
            </div>

            {(stores.length + bannedStores.length) >= 4 && (
              <div style={{ position: 'relative', width: '250px' }}>
                <Search size={14} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: theme.textMuted }} />
                <input 
                  type="text"
                  aria-label="Cari profil katalog"
                  placeholder="Cari katalog..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.55rem 0.85rem 0.55rem 2.3rem',
                    fontSize: '0.8rem',
                    borderRadius: '0.65rem',
                    backgroundColor: theme.bgCard,
                    border: `1px solid ${theme.borderLight}`,
                    color: theme.textPrimary,
                    outline: 'none',
                    boxSizing: 'border-box',
                    boxShadow: theme.isLight ? '0 1px 3px rgba(0, 0, 0, 0.04)' : 'none'
                  }}
                />
              </div>
            )}
          </div>

          {/* Stores List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {filteredStores.map((store) => {
              const isBanned = store.dormancy_status === 'banned' || store.is_blacklisted;
              const isSuspended = store.dormancy_status === 'suspended' || store.is_suspended;
              // RULE: Pada fresh login, effectiveActiveSlug adalah NULL, sehingga TIDAK ADA yang isCurrent (semua netral!)
              const isCurrent = effectiveActiveSlug && store.slug.toLowerCase() === effectiveActiveSlug.toLowerCase();
              const isHovered = hoveredStoreId === store.id;
              const isSwitching = switchingSlug === store.slug;

              return (
                <div
                  key={store.id}
                  onMouseEnter={() => setHoveredStoreId(store.id)}
                  onMouseLeave={() => setHoveredStoreId(null)}
                  onClick={() => {
                    if (!isBanned && !isSwitching) {
                      onSelectStore(store);
                    }
                  }}
                  style={{
                    padding: '1.1rem 1.35rem',
                    borderRadius: '1rem',
                    border: isCurrent 
                      ? `2px solid ${theme.primary}` 
                      : isHovered && !isBanned
                      ? `1px solid ${theme.borderHover}`
                      : isBanned
                      ? '1px solid rgba(239, 68, 68, 0.3)'
                      : `1px solid ${theme.borderLight}`,
                    backgroundColor: isCurrent 
                      ? theme.userCardBg
                      : isHovered && !isBanned
                      ? theme.bgCardHover
                      : isBanned
                      ? (theme.isLight ? 'rgba(239, 68, 68, 0.04)' : 'rgba(15, 23, 42, 0.45)')
                      : theme.bgCard,
                    boxShadow: isCurrent 
                      ? `0 4px 20px ${theme.primaryGlow}` 
                      : isHovered && !isBanned
                      ? (theme.isLight ? '0 6px 20px rgba(0, 0, 0, 0.06)' : '0 6px 20px rgba(0, 0, 0, 0.3)')
                      : theme.isLight
                      ? '0 2px 8px rgba(0, 0, 0, 0.03)'
                      : 'none',
                    opacity: isBanned ? 0.65 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1.25rem',
                    cursor: isBanned ? 'not-allowed' : 'pointer',
                    transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                    transform: isHovered && !isBanned ? 'translateY(-2px)' : 'none'
                  }}
                >
                  {/* Left Store Info */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flex: 1, minWidth: 0 }}>
                    {/* Store Logo / Initials */}
                    <div 
                      style={{
                        width: '48px',
                        height: '48px',
                        borderRadius: '12px',
                        backgroundColor: isBanned 
                          ? 'rgba(239, 68, 68, 0.15)' 
                          : theme.userCardBg,
                        border: isCurrent ? `1px solid ${theme.primary}` : `1px solid ${theme.borderLight}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                        flexShrink: 0
                      }}
                    >
                      {store.store_logo_url ? (
                        <img 
                          src={store.store_logo_url} 
                          alt={store.store_title} 
                          style={{ width: '100%', height: '100%', objectFit: 'contain' }} 
                        />
                      ) : (
                        <span style={{ fontSize: '1.25rem', fontWeight: 800, color: isBanned ? 'var(--status-danger-text, var(--status-closed-text, #b91c1c))' : 'var(--primary-strong, var(--primary))' }}>
                          {(store.store_title || store.slug || 'K').charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>

                    {/* Meta Title & Badges */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                        <h4 
                          style={{ 
                            margin: 0, 
                            fontSize: '1rem', 
                            fontWeight: 800, 
                            color: isBanned ? theme.textMuted : theme.textPrimary,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                        >
                          {store.store_title || store.slug}
                        </h4>

                        {/* Plan Badge */}
                        <span 
                          style={{
                            fontSize: '0.65rem',
                            fontWeight: 800,
                            padding: '0.15rem 0.55rem',
                            borderRadius: '4px',
                            backgroundColor: store.plan === 'pro_business' ? 'rgba(245, 158, 11, 0.15)' : store.plan === 'pro_starter' ? 'rgba(56, 189, 248, 0.15)' : (theme.isLight ? 'rgba(0, 0, 0, 0.06)' : 'rgba(255, 255, 255, 0.08)'),
                            color: store.plan === 'pro_business' ? (theme.isLight ? '#92400e' : '#fcd34d') : store.plan === 'pro_starter' ? (theme.isLight ? '#0369a1' : '#7dd3fc') : theme.textMuted,
                            border: `1px solid ${theme.borderLight}`,
                            textTransform: 'uppercase'
                          }}
                        >
                          {store.plan === 'pro_business' ? 'Bisnis' : store.plan === 'pro_starter' ? 'Starter' : 'Free'}
                        </span>

                        {/* Status Badges */}
                        {isBanned && (
                          <span style={{ fontSize: '0.65rem', fontWeight: 800, color: 'var(--status-danger-text, var(--status-closed-text, #b91c1c))', backgroundColor: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)', padding: '0.12rem 0.5rem', borderRadius: '4px' }}>
                            DIBLOKIR
                          </span>
                        )}

                        {isSuspended && (
                          <span style={{ fontSize: '0.65rem', fontWeight: 800, color: 'var(--status-warning-text, #92400e)', backgroundColor: 'rgba(245, 158, 11, 0.15)', border: '1px solid rgba(245, 158, 11, 0.3)', padding: '0.12rem 0.5rem', borderRadius: '4px' }}>
                            DIBEKUKAN SEMENTARA
                          </span>
                        )}

                        {/* Hanya muncul jika memang ada toko yang aktif dibuka (bukan saat fresh login) */}
                        {isCurrent && (
                          <span style={{ 
                            fontSize: '0.65rem', 
                            fontWeight: 800, 
                            color: theme.isLight ? '#1d4ed8' : '#93c5fd', 
                            backgroundColor: theme.userCardBg, 
                            border: `1px solid ${theme.borderHover}`, 
                            padding: '0.15rem 0.6rem', 
                            borderRadius: '4px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem'
                          }}>
                            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: theme.isLight ? '#1d4ed8' : '#93c5fd', display: 'inline-block' }} />
                            SEDANG DIBUKA
                          </span>
                        )}
                      </div>

                      {/* Store Slug and Item Count */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginTop: '0.35rem', fontSize: '0.78rem', color: theme.textMuted, minWidth: 0 }}>
                        <span style={{ fontFamily: 'monospace', color: theme.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: '0 1 auto' }}>
                          catavor.com/{store.slug}
                        </span>
                        <span style={{ opacity: 0.5, flexShrink: 0 }}>•</span>
                        <span style={{ whiteSpace: 'nowrap', flexShrink: 0, fontWeight: 600, color: theme.textSecondary }}>
                          {Number(store.item_count ?? (store as any).products_count ?? (store as any).product_count ?? (store as any).total_items ?? (store as any).total_products ?? 0)} Item
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Action Button */}
                  <div style={{ flexShrink: 0 }}>
                    {isBanned ? (
                      <span style={{ fontSize: '0.78rem', color: theme.textMuted, fontWeight: 600 }}>
                        Akses Dicabut
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isSwitching}
                        style={{
                          padding: '0.6rem 1.25rem',
                          borderRadius: '0.7rem',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                          cursor: 'pointer',
                          transition: 'all 0.18s ease',
                          ...(isSuspended ? {
                            backgroundColor: 'rgba(245, 158, 11, 0.15)',
                            color: theme.isLight ? '#92400e' : '#fcd34d',
                            border: '1px solid rgba(245, 158, 11, 0.35)'
                          } : isCurrent ? {
                            backgroundColor: '#1d4ed8',
                            backgroundImage: theme.headerGradient,
                            color: '#ffffff',
                            border: 'none',
                            boxShadow: `0 4px 14px ${theme.primaryGlow}`
                          } : {
                            backgroundColor: theme.userCardBg,
                            color: theme.isLight ? '#1d4ed8' : '#93c5fd',
                            border: `1px solid ${theme.borderHover}`
                          })
                        }}
                      >
                        {isSwitching ? (
                          <>
                            <RefreshCw size={14} className="animate-spin" />
                            <span>Membuka...</span>
                          </>
                        ) : isSuspended ? (
                          <>
                            <AlertTriangle size={14} />
                            <span>Lihat Status Banding</span>
                            <ArrowRight size={14} />
                          </>
                        ) : (
                          <>
                            <span>{isCurrent ? 'Sedang Dibuka' : 'Buka Dashboard'}</span>
                            <ArrowRight size={14} />
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Permanently Banned Catalogs Section (QA #3) */}
          {filteredBannedStores.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: filteredStores.length > 0 ? '0.4rem' : 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.74rem', fontWeight: 800, color: theme.isLight ? '#b91c1c' : '#fda4af', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                <Ban size={14} />
                <span>Katalog Diblokir Permanen ({filteredBannedStores.length})</span>
              </div>
              {filteredBannedStores.map((bs) => (
                <div
                  key={`banned-${bs.id}-${bs.slug}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedBannedStore(bs)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedBannedStore(bs);
                    }
                  }}
                  style={{
                    padding: '1.05rem 1.3rem',
                    borderRadius: '1rem',
                    border: '1px solid rgba(225, 29, 72, 0.38)',
                    backgroundColor: theme.isLight ? 'rgba(254, 242, 242, 0.85)' : 'rgba(225, 29, 72, 0.08)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1.15rem',
                    cursor: 'pointer',
                    transition: 'all 0.18s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.95rem', flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        width: '46px',
                        height: '46px',
                        borderRadius: '12px',
                        backgroundColor: 'rgba(225, 29, 72, 0.14)',
                        border: '1px solid rgba(225, 29, 72, 0.35)',
                        color: '#e11d48',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}
                    >
                      <Ban size={20} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: theme.textPrimary }}>
                          {bs.store_title || bs.slug}
                        </h4>
                        <span
                          style={{
                            fontSize: '0.66rem',
                            fontWeight: 800,
                            letterSpacing: '0.04em',
                            color: '#ffffff',
                            backgroundColor: '#dc2626',
                            padding: '0.15rem 0.55rem',
                            borderRadius: '999px'
                          }}
                        >
                          DIBLOKIR PERMANEN
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.32rem', fontSize: '0.76rem', color: theme.textSecondary }}>
                        <span style={{ fontFamily: 'monospace', color: theme.textMuted }}>catavor.com/{bs.slug}</span>
                        {bs.case_number && (
                          <>
                            <span style={{ opacity: 0.5 }}>•</span>
                            <span style={{ fontFamily: 'monospace', fontWeight: 700, color: theme.isLight ? '#991b1b' : '#fda4af' }}>
                              Kasus #{bs.case_number}
                            </span>
                          </>
                        )}
                        {bs.reason_label && (
                          <>
                            <span style={{ opacity: 0.5 }}>•</span>
                            <span style={{ fontWeight: 600 }}>{bs.reason_label}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedBannedStore(bs);
                    }}
                    style={{
                      padding: '0.55rem 1rem',
                      borderRadius: '0.65rem',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      border: '1px solid rgba(225, 29, 72, 0.42)',
                      backgroundColor: theme.isLight ? '#ffffff' : 'rgba(225, 29, 72, 0.16)',
                      color: theme.isLight ? '#b91c1c' : '#fda4af',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      flexShrink: 0
                    }}
                  >
                    <span>Lihat Penjelasan</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {loading && stores.length === 0 && bannedStores.length === 0 ? (
            <div
              role="status"
              aria-busy="true"
              aria-label="Memuat daftar profil katalog"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                gap: '0.85rem',
                padding: '0.5rem 0',
              }}
            >
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '1.15rem',
                    borderRadius: '1rem',
                    backgroundColor: theme.isLight ? 'rgba(0, 0, 0, 0.03)' : 'rgba(255, 255, 255, 0.03)',
                    border: `1px solid ${theme.borderLight}`,
                    minHeight: '148px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div
                      style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '0.75rem',
                        backgroundColor: theme.isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.08)',
                      }}
                    />
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      <div style={{ height: '14px', width: '70%', borderRadius: '6px', backgroundColor: theme.isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.08)' }} />
                      <div style={{ height: '11px', width: '48%', borderRadius: '6px', backgroundColor: theme.isLight ? 'rgba(15, 23, 42, 0.05)' : 'rgba(255, 255, 255, 0.05)' }} />
                    </div>
                  </div>
                  <div style={{ height: '36px', width: '100%', borderRadius: '0.65rem', backgroundColor: theme.isLight ? 'rgba(15, 23, 42, 0.06)' : 'rgba(255, 255, 255, 0.06)' }} />
                </div>
              ))}
            </div>
          ) : filteredStores.length === 0 && filteredBannedStores.length === 0 && (
            <div 
              style={{
                textAlign: 'center',
                padding: '3rem 1.5rem',
                borderRadius: '1rem',
                backgroundColor: theme.isLight ? 'rgba(0, 0, 0, 0.02)' : 'rgba(255, 255, 255, 0.02)',
                border: `1px dashed ${theme.borderLight}`
              }}
            >
              <Store size={36} style={{ color: theme.textMuted, margin: '0 auto 0.75rem' }} />
              <h4 style={{ color: theme.textPrimary, fontSize: '1rem', margin: '0 0 0.35rem' }}>
                {searchQuery ? 'Profil Katalog Tidak Ditemukan' : 'Belum Ada Profil Katalog Aktif'}
              </h4>
              <p style={{ color: theme.textMuted, fontSize: '0.82rem', margin: 0 }}>
                {searchQuery
                  ? `Tidak ada katalog yang cocok dengan kata kunci "${searchQuery}"`
                  : effectiveCanCreateStore
                    ? 'Akun Anda tetap aktif dan aman. Silakan daftarkan profil katalog baru menggunakan tombol di bawah untuk memulai etalase bisnis.'
                    : 'Pembuatan katalog baru pada akun ini sedang diblokir sesuai kebijakan kepatuhan platform.'}
              </p>
            </div>
          )}
        </div>

        {/* Bottom Footer Actions */}
        <div 
          style={{
            padding: '1.15rem 2rem',
            borderTop: `1px solid ${theme.borderLight}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            flexWrap: 'wrap',
            backgroundColor: theme.headerBg,
            boxShadow: theme.isLight ? '0 -2px 10px rgba(0, 0, 0, 0.03)' : 'none',
            flexShrink: 0
          }}
        >
          <div style={{ fontSize: '0.78rem', color: theme.textMuted, flex: '1 1 260px' }}>
            {!effectiveCanCreateStore ? (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', color: theme.isLight ? '#b91c1c' : '#fca5a5', fontWeight: 700 }}>
                <Lock size={14} style={{ flexShrink: 0 }} />
                <span>Pembuatan katalog baru diblokir karena akun memiliki riwayat katalog diblokir permanen.</span>
              </div>
            ) : (
              <>
                Butuh bantuan? Kunjungi <a href="/bantuan" target="_blank" rel="noreferrer" style={{ color: theme.isLight ? '#1d4ed8' : '#93c5fd', textDecoration: 'underline' }}>Pusat Dukungan Catavor</a>
              </>
            )}
          </div>

          <button
            type="button"
            disabled={!effectiveCanCreateStore}
            aria-disabled={!effectiveCanCreateStore}
            title={!effectiveCanCreateStore ? 'Pembuatan katalog baru diblokir karena akun memiliki riwayat pemblokiran permanen.' : undefined}
            onClick={() => {
              if (!effectiveCanCreateStore) return;
              if (dialogRef.current) {
                const h = Math.round(dialogRef.current.getBoundingClientRect().height);
                if (h > 0) {
                  setChooserHeightPx(h);
                  setAnimatedHeightPx(h);
                }
              }
              onCreateNewStore();
            }}
            style={{
              padding: '0.65rem 1.25rem',
              borderRadius: '0.75rem',
              fontSize: '0.84rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              cursor: effectiveCanCreateStore ? 'pointer' : 'not-allowed',
              border: effectiveCanCreateStore ? 'none' : `1px solid ${theme.borderLight}`,
              backgroundColor: effectiveCanCreateStore ? '#1d4ed8' : (theme.isLight ? '#e2e8f0' : 'rgba(148, 163, 184, 0.14)'),
              backgroundImage: effectiveCanCreateStore ? theme.headerGradient : 'none',
              color: effectiveCanCreateStore ? '#ffffff' : theme.textMuted,
              opacity: effectiveCanCreateStore ? 1 : 0.72,
              boxShadow: effectiveCanCreateStore ? `0 4px 16px ${theme.primaryGlow}` : 'none',
              transition: 'all 0.18s ease'
            }}
          >
            {effectiveCanCreateStore ? <Plus size={16} /> : <Lock size={15} />}
            <span>{effectiveCanCreateStore ? 'Daftarkan Profil Katalog Baru' : 'Buat Katalog Diblokir'}</span>
          </button>
        </div>
          </div>

          {/* Pane 1: Embedded Create Store Form */}
          <div
            aria-hidden={!isShowingCreatePane}
            {...(!isShowingCreatePane ? ({ inert: '' } as any) : {})}
            style={{
              width: '50%',
              flex: '0 0 50%',
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {shouldRenderCreatePane ? createStoreContent : null}
          </div>
        </div>
      </div>

      <MerchantBannedExplanationModal
        store={selectedBannedStore}
        onClose={() => setSelectedBannedStore(null)}
        device="desktop"
        isDark={!theme.isLight}
      />
    </div>
  );
};
