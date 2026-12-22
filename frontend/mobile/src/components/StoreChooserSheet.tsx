import React, { useEffect, useRef, useState } from 'react';
import { useMerchantAdminTheme } from '../../../shared/theme/merchantAdminTheme';
import { getStoreChooserAdminTheme } from '../../../shared/theme/storeChooserTheme';
import {
  Layers,
  ShieldAlert,
  Check,
  ChevronRight,
  Plus,
  ArrowLeft,
  LogOut,
  AlertTriangle,
  Store,
  RefreshCw,
  Search,
  Info,
  Ban,
} from 'lucide-react';
import {
  MerchantBannedExplanationModal,
  type BannedStoreSummary,
} from '../../../shared/compliance/MerchantComplianceComponents';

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

interface StoreChooserSheetProps {
  isOpen: boolean;
  onClose?: () => void;
  canDismiss?: boolean;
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
  /** In-sheet drill-down: show create store form as Pane 1 inside the same bottom sheet. */
  isCreateStoreOpen?: boolean;
  createStoreContent?: React.ReactNode;
  onCancelCreateStore?: () => void;
  createStoreLoading?: boolean;
  createStoreTitleId?: string;
}

const RESERVED_SLUGS = [
  'api', 'sanctum', 'desktop', 'mobile', 'tablet', 'assets', 'login', 'forgot-password', 'reset-password', 'register', 'checkout', 'admin',
  'catavor', 'catafor', 'katavor', 'katafor', 'platform', 'system', 'ops', 'dashboard',
  'terms', 'privacy', 'acceptable_use', 'acceptable-use', 'syarat-ketentuan', 'kebijakan-privasi',
  'ketentuan-penggunaan', 'policies', 'kebijakan', 'legal', 'prohibited', 'barang-terlarang',
  'ketentuan-langganan', 'transactions', 'pedoman-transaksi', 'moderation', 'standar-moderasi',
  'explore', 'directory', 'settings', 'notifications', 'articles', 'subscription', 'langganan',
  'help', 'bantuan', 'support', 'catalogs', 'select-catalog', 'stores',
];

export const StoreChooserSheet: React.FC<StoreChooserSheetProps> = ({
  isOpen,
  onClose,
  canDismiss: canDismissProp,
  user,
  stores,
  bannedStores,
  canCreateStore,
  activeSlug,
  complianceAlert,
  onSelectStore,
  onCreateNewStore,
  onLogout,
  switchingSlug,
  isFirstTimeLogin = false,
  activeTheme,
  isCreateStoreOpen = false,
  createStoreContent,
  onCancelCreateStore,
  createStoreLoading = false,
  createStoreTitleId,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBannedStore, setSelectedBannedStore] = useState<BannedStoreSummary | null>(null);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  const [prevCreateOpen, setPrevCreateOpen] = useState(isCreateStoreOpen);
  const [isCreatePaneVisible, setIsCreatePaneVisible] = useState(false);
  const [isExitingCreate, setIsExitingCreate] = useState(false);
  const [chooserHeightPx, setChooserHeightPx] = useState<number | null>(null);
  const [animatedSheetHeight, setAnimatedSheetHeight] = useState<number | null>(null);

  if (prevIsOpen !== isOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setIsDragging(false);
      setDragOffset(0);
      if (!isCreateStoreOpen) {
        setIsCreatePaneVisible(false);
        setIsExitingCreate(false);
        setAnimatedSheetHeight(null);
      }
    } else {
      setIsCreatePaneVisible(false);
      setIsExitingCreate(false);
      setAnimatedSheetHeight(null);
      setChooserHeightPx(null);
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
        setAnimatedSheetHeight(chooserHeightPx);
      }
    }
  }

  const sheetRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const startYRef = useRef(0);
  const dragOffsetRef = useRef(0);
  const closingRef = useRef(false);
  const closeTimerRef = useRef<number | null>(null);
  const createExitTimerRef = useRef<number | null>(null);
  const createEnterRafRef = useRef<number | null>(null);
  const createEnterRaf2Ref = useRef<number | null>(null);

  const { adminDataTheme } = useMerchantAdminTheme(false);

  useEffect(() => {
    if (createEnterRafRef.current !== null) {
      window.cancelAnimationFrame(createEnterRafRef.current);
      createEnterRafRef.current = null;
    }
    if (createEnterRaf2Ref.current !== null) {
      window.cancelAnimationFrame(createEnterRaf2Ref.current);
      createEnterRaf2Ref.current = null;
    }
    if (createExitTimerRef.current !== null) {
      window.clearTimeout(createExitTimerRef.current);
      createExitTimerRef.current = null;
    }

    if (isOpen && isCreateStoreOpen) {
      const targetCreateH = Math.round(Math.min(window.innerHeight * 0.9, 740));
      createEnterRafRef.current = window.requestAnimationFrame(() => {
        createEnterRafRef.current = null;
        createEnterRaf2Ref.current = window.requestAnimationFrame(() => {
          createEnterRaf2Ref.current = null;
          setIsCreatePaneVisible(true);
          setAnimatedSheetHeight(targetCreateH);
        });
      });
    } else if (isExitingCreate) {
      createExitTimerRef.current = window.setTimeout(() => {
        setIsExitingCreate(false);
        setAnimatedSheetHeight(null);
        createExitTimerRef.current = null;
      }, 310);
    }

    return () => {
      if (createEnterRafRef.current !== null) {
        window.cancelAnimationFrame(createEnterRafRef.current);
        createEnterRafRef.current = null;
      }
      if (createEnterRaf2Ref.current !== null) {
        window.cancelAnimationFrame(createEnterRaf2Ref.current);
        createEnterRaf2Ref.current = null;
      }
      if (createExitTimerRef.current !== null) {
        window.clearTimeout(createExitTimerRef.current);
        createExitTimerRef.current = null;
      }
    };
  }, [isOpen, isCreateStoreOpen, isExitingCreate]);

  useEffect(() => {
    if (isOpen) {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      closingRef.current = false;
      isDraggingRef.current = false;
      dragOffsetRef.current = 0;
    }
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const isFreshLogin = Boolean(isFirstTimeLogin || complianceAlert || !activeSlug);
  const effectiveActiveSlug = isFreshLogin ? null : activeSlug;
  const canDismiss = typeof canDismissProp === 'boolean' ? canDismissProp : Boolean(effectiveActiveSlug && onClose);
  const shouldRenderCreatePane = Boolean(createStoreContent && (isCreateStoreOpen || isExitingCreate));
  const isShowingCreatePane = Boolean(createStoreContent && isCreateStoreOpen && isCreatePaneVisible);

  // Always lock Store Chooser Sheet to Merchant Admin Light/Dark default (never public storefront themes).
  const resolvedAdminInput =
    activeTheme === 'admin-light' || activeTheme === 'admin-dark'
      ? activeTheme
      : adminDataTheme;
  const theme = getStoreChooserAdminTheme(resolvedAdminInput);

  const triggerDismiss = () => {
    if (closingRef.current || !canDismiss || !onClose) return;
    closingRef.current = true;
    isDraggingRef.current = false;
    setIsDragging(false);
    const exitY = Math.max(typeof window !== 'undefined' ? window.innerHeight : 720, 640);
    dragOffsetRef.current = exitY;
    setDragOffset(exitY);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      closingRef.current = false;
      dragOffsetRef.current = 0;
      setDragOffset(0);
      onClose();
    }, 240);
  };

  const handleDragStart = (clientY: number) => {
    if (closingRef.current || (isCreateStoreOpen && createStoreLoading)) return;
    startYRef.current = clientY;
    isDraggingRef.current = true;
    setIsDragging(true);
  };

  const handleDragMove = (clientY: number) => {
    if (!isDraggingRef.current || closingRef.current) return;
    if (isCreateStoreOpen && createStoreLoading) return;
    const delta = clientY - startYRef.current;
    const nextOffset = delta >= 0 ? delta : -24 * (1 - Math.exp(delta / 80));
    dragOffsetRef.current = nextOffset;
    setDragOffset(nextOffset);
  };

  const handleDragEnd = () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setIsDragging(false);
    if (isCreateStoreOpen) {
      if (!createStoreLoading && dragOffsetRef.current >= 70 && onCancelCreateStore) {
        dragOffsetRef.current = 0;
        setDragOffset(0);
        onCancelCreateStore();
        return;
      }
      dragOffsetRef.current = 0;
      setDragOffset(0);
      return;
    }
    if (dragOffsetRef.current >= 70 && canDismiss) {
      triggerDismiss();
      return;
    }
    dragOffsetRef.current = 0;
    setDragOffset(0);
  };

  const effectiveBannedStores: BannedStoreSummary[] = (() => {
    if (Array.isArray(bannedStores)) return bannedStores;
    try {
      const raw = localStorage.getItem('catavor_banned_stores');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  })();

  const effectiveCanCreateStore: boolean = (() => {
    if (typeof canCreateStore === 'boolean') return canCreateStore;
    if (effectiveBannedStores.length > 0) return false;
    try {
      return localStorage.getItem('catavor_can_create_store') !== 'false';
    } catch {
      return true;
    }
  })();

  const filteredBannedStores = effectiveBannedStores.filter((st) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (st.store_title && st.store_title.toLowerCase().includes(q)) ||
      (st.slug && st.slug.toLowerCase().includes(q))
    );
  });

  const filteredStores = stores
    .filter((st) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        (st.store_title && st.store_title.toLowerCase().includes(q)) ||
        (st.slug && st.slug.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      if (!effectiveActiveSlug) return 0;
      const aIsActive = a.slug?.toLowerCase() === effectiveActiveSlug.toLowerCase();
      const bIsActive = b.slug?.toLowerCase() === effectiveActiveSlug.toLowerCase();
      if (aIsActive && !bIsActive) return -1;
      if (!aIsActive && bIsActive) return 1;
      return 0;
    });

  return (
    <div
      data-store-chooser-theme={theme.themeId}
      data-theme={theme.themeId}
      onClick={() => {
        if (isCreateStoreOpen) {
          if (!createStoreLoading && onCancelCreateStore) onCancelCreateStore();
          return;
        }
        if (canDismiss) triggerDismiss();
      }}
      onTouchMove={(e) => {
        if (e.touches[0]) handleDragMove(e.touches[0].clientY);
      }}
      onTouchEnd={handleDragEnd}
      onMouseMove={(e) => handleDragMove(e.clientY)}
      onMouseUp={handleDragEnd}
      style={{
        ...(theme.cssVars as React.CSSProperties),
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        backgroundColor: theme.isLight ? 'rgba(15, 23, 42, 0.52)' : 'rgba(5, 10, 24, 0.78)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        fontFamily: theme.fontFamily,
        animation: 'fadeIn 0.2s ease-out',
      }}
    >
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={isShowingCreatePane && createStoreTitleId ? createStoreTitleId : 'mobile-store-chooser-title'}
        data-bottom-sheet="true"
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          width: '100%',
          height: animatedSheetHeight !== null
            ? `${animatedSheetHeight}px`
            : shouldRenderCreatePane
              ? 'min(90dvh, 740px)'
              : undefined,
          maxHeight: '90dvh',
          borderTopLeftRadius: '1.5rem',
          borderTopRightRadius: '1.5rem',
          backgroundColor: theme.bgDeep,
          borderTop: `1px solid ${theme.borderLight}`,
          boxShadow: '0 -16px 40px rgba(0, 0, 0, 0.28)',
          display: 'flex',
          flexDirection: 'column',
          transform: `translate3d(0, ${dragOffset}px, 0)`,
          transition: isDragging
            ? 'none'
            : 'transform 0.26s cubic-bezier(0.16, 1, 0.3, 1), height 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {/* Solid Overdrag Apron */}
        <div
          data-sheet-apron="true"
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: '-64px',
            height: '66px',
            backgroundColor: theme.headerBg,
            pointerEvents: 'none',
          }}
        />

        {/* Single Top Drag Handle Bar shared across both drill-down panes */}
        <div
          onTouchStart={(e) => { if (e.touches[0]) handleDragStart(e.touches[0].clientY); }}
          onTouchMove={(e) => { if (e.touches[0]) handleDragMove(e.touches[0].clientY); }}
          onTouchEnd={handleDragEnd}
          onMouseDown={(e) => handleDragStart(e.clientY)}
          onMouseMove={(e) => handleDragMove(e.clientY)}
          onMouseUp={handleDragEnd}
          style={{
            touchAction: 'none',
            cursor: 'grab',
            borderTopLeftRadius: '1.5rem',
            borderTopRightRadius: '1.5rem',
            backgroundColor: theme.headerBg,
            display: 'flex',
            justifyContent: 'center',
            padding: '0.6rem 1.15rem 0.45rem',
            flexShrink: 0,
          }}
        >
          <div
            style={{
              width: '40px',
              height: '4px',
              borderRadius: '999px',
              backgroundColor: theme.isLight ? 'rgba(15, 23, 42, 0.2)' : 'rgba(241, 245, 249, 0.28)',
            }}
          />
        </div>

        {/* Single-Sheet Horizontal Drill-Down Track (Pane 0: Chooser, Pane 1: Create Store) */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            width: '100%',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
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
              {/* Clean Mobile Sheet Header (zero buttons in top 96px) */}
              <div
                onTouchStart={(e) => { if (e.touches[0]) handleDragStart(e.touches[0].clientY); }}
                onTouchMove={(e) => { if (e.touches[0]) handleDragMove(e.touches[0].clientY); }}
                onTouchEnd={handleDragEnd}
                onMouseDown={(e) => handleDragStart(e.clientY)}
                onMouseMove={(e) => handleDragMove(e.clientY)}
                onMouseUp={handleDragEnd}
                style={{
                  touchAction: 'none',
                  padding: '0.25rem 1.15rem 0.9rem',
                  borderBottom: `1px solid ${theme.borderLight}`,
                  backgroundColor: theme.headerBg,
                  boxShadow: theme.isLight ? '0 1px 6px rgba(0, 0, 0, 0.04)' : 'none',
                  flexShrink: 0,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', touchAction: 'none' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                backgroundColor: '#1d4ed8',
                backgroundImage: theme.headerGradient,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                boxShadow: `0 4px 14px ${theme.primaryGlow}`,
                flexShrink: 0,
              }}
            >
              <Layers size={18} />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <h2
                id="mobile-store-chooser-title"
                style={{ fontSize: '0.98rem', fontWeight: 800, margin: 0, color: theme.textPrimary, letterSpacing: '-0.01em' }}
              >
                Pusat Profil Katalog
              </h2>
              <span style={{ fontSize: '0.72rem', color: theme.textMuted }}>
                Multi-Katalog Hub • {stores.length} Profil
              </span>
            </div>
          </div>
        </div>

        {/* Main Content List with Touch Scroll Isolation */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
            overscrollBehavior: 'contain',
            padding: '1rem 1rem 1.25rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.85rem',
            scrollbarWidth: 'thin',
            scrollbarColor: theme.isLight ? 'rgba(0, 0, 0, 0.15) transparent' : 'rgba(255, 255, 255, 0.2) transparent',
          }}
        >
          {/* Contextual Notice Banner (Compliance / Deleted Catalog / Not Found Recovery) */}
          {(() => {
            if (!complianceAlert) return null;
            const bSlug = complianceAlert.deletedSlug || complianceAlert.bannedSlug;
            if (bSlug && RESERVED_SLUGS.includes(bSlug.toLowerCase())) return null;

            const targetStore = stores.find((s) => s.slug?.toLowerCase() === bSlug?.toLowerCase());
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
                  : 'Pemberitahuan Kepatuhan';

            return (
              <div
                role="status"
                aria-live="polite"
                style={{
                  padding: '0.95rem 1rem',
                  borderRadius: '0.85rem',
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
                  gap: '0.75rem',
                  boxShadow: '0 4px 14px rgba(0, 0, 0, 0.08)',
                }}
              >
                <div
                  style={{
                    width: '32px',
                    height: '32px',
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
                    flexShrink: 0,
                    marginTop: '2px',
                  }}
                >
                  {isInformational ? <Info size={17} strokeWidth={1.75} /> : <ShieldAlert size={18} />}
                </div>
                <div style={{ flex: 1 }}>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      color: isInformational
                        ? 'var(--primary-strong, #1d4ed8)'
                        : complianceAlert.type === 'banned'
                          ? 'var(--status-danger-text, var(--status-closed-text, #b91c1c))'
                          : 'var(--status-warning-text, #92400e)',
                      display: 'block',
                      marginBottom: '0.2rem',
                    }}
                  >
                    {headingText}
                  </span>
                  <p style={{ margin: 0, fontSize: '0.78rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                    {alertMessage}
                  </p>
                  {complianceAlert.type === 'banned' && (() => {
                    const matched = (bannedStores || []).find(
                      (b) => bSlug && String(b.slug || '').toLowerCase() === String(bSlug).toLowerCase()
                    ) || (bannedStores || [])[0];
                    if (!matched) return null;
                    return (
                      <button
                        type="button"
                        onClick={() => setSelectedBannedStore(matched)}
                        style={{
                          marginTop: '0.55rem',
                          minHeight: '44px',
                          padding: '0.45rem 0.9rem',
                          borderRadius: '0.6rem',
                          border: '1px solid rgba(225, 29, 72, 0.42)',
                          backgroundColor: theme.isLight ? '#ffffff' : 'rgba(225, 29, 72, 0.16)',
                          color: theme.isLight ? '#b91c1c' : '#fda4af',
                          fontSize: '0.76rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        Lihat Penjelasan &amp; Keberatan
                      </button>
                    );
                  })()}
                </div>
              </div>
            );
          })()}

          {/* User Card + Account Logout (placed cleanly in body below top 96px header zone) */}
          <div
            style={{
              padding: '0.85rem 1rem',
              borderRadius: '0.85rem',
              backgroundColor: theme.userCardBg,
              border: `1px solid ${theme.borderLight}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
            }}
          >
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: '0.9rem', fontWeight: 800, color: theme.textPrimary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.name || 'Pengelola'}
              </div>
              <div style={{ fontSize: '0.74rem', color: theme.textMuted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.email || '-'}
              </div>
            </div>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                style={{
                  minHeight: '44px',
                  padding: '0.45rem 0.85rem',
                  borderRadius: '0.6rem',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.38rem',
                  backgroundColor: theme.isLight ? 'rgba(239, 68, 68, 0.08)' : 'rgba(239, 68, 68, 0.15)',
                  color: 'var(--status-danger-text, var(--status-closed-text, #b91c1c))',
                  border: '1px solid rgba(239, 68, 68, 0.28)',
                  cursor: 'pointer',
                  flexShrink: 0,
                  transition: 'all 0.18s ease',
                }}
                title="Keluar Sesi Akun"
              >
                <LogOut size={14} />
                <span>Keluar</span>
              </button>
            )}
          </div>

          {/* Search Bar if 4 or more stores */}
          {stores.length >= 4 && (
            <div style={{ position: 'relative' }}>
              <Search size={15} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: theme.textMuted, pointerEvents: 'none' }} />
              <input
                type="text"
                aria-label="Cari profil katalog"
                placeholder="Cari profil katalog..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  minHeight: '46px',
                  padding: '0.65rem 0.85rem 0.65rem 2.35rem',
                  fontSize: '0.84rem',
                  borderRadius: '0.7rem',
                  backgroundColor: theme.bgCard,
                  border: `1px solid ${theme.borderLight}`,
                  color: theme.textPrimary,
                  outline: 'none',
                  boxSizing: 'border-box',
                  boxShadow: theme.isLight ? '0 1px 3px rgba(0, 0, 0, 0.04)' : 'none',
                }}
              />
            </div>
          )}

          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: theme.textMuted, textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: '0.1rem' }}>
            Daftar Profil Katalog Anda
          </div>

          {/* Stores List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            {filteredStores.map((store) => {
              const isBanned = store.dormancy_status === 'banned' || store.is_blacklisted;
              const isSuspended = store.dormancy_status === 'suspended' || store.is_suspended;
              // RULE: Pada fresh login, effectiveActiveSlug adalah NULL, sehingga TIDAK ADA yang isCurrent (semua netral!)
              const isCurrent = Boolean(effectiveActiveSlug && store.slug.toLowerCase() === effectiveActiveSlug.toLowerCase());
              const isSwitching = switchingSlug === store.slug;

              return (
                <div
                  key={store.id}
                  aria-current={isCurrent ? 'true' : undefined}
                  onClick={() => {
                    if (isBanned) {
                      const matched = effectiveBannedStores.find((b) => b.slug?.toLowerCase() === store.slug?.toLowerCase());
                      setSelectedBannedStore(
                        matched || {
                          id: store.id,
                          slug: store.slug,
                          store_title: store.store_title || store.slug,
                          store_logo_url: store.store_logo_url,
                          plan: store.plan,
                          dormancy_status: 'banned',
                        }
                      );
                      return;
                    }
                    if (!isSwitching) {
                      onSelectStore(store);
                    }
                  }}
                  style={{
                    minHeight: '60px',
                    padding: '0.68rem 0.72rem 0.68rem 0.85rem',
                    borderRadius: '0.88rem',
                    border: isCurrent
                      ? `1.5px solid ${theme.primary}`
                      : isBanned
                        ? '1px solid rgba(239, 68, 68, 0.3)'
                        : `1px solid ${theme.borderLight}`,
                    backgroundColor: isCurrent
                      ? theme.userCardBg
                      : isBanned
                        ? (theme.isLight ? 'rgba(239, 68, 68, 0.04)' : 'rgba(15, 23, 42, 0.4)')
                        : theme.bgCard,
                    boxShadow: isCurrent
                      ? `0 3px 14px ${theme.primaryGlow}`
                      : theme.isLight
                        ? '0 1px 6px rgba(0, 0, 0, 0.035)'
                        : 'none',
                    opacity: isBanned ? 0.65 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.65rem',
                    cursor: isBanned ? 'not-allowed' : 'pointer',
                    transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        width: '38px',
                        height: '38px',
                        borderRadius: '9px',
                        backgroundColor: isBanned
                          ? 'rgba(239, 68, 68, 0.15)'
                          : theme.userCardBg,
                        border: isCurrent ? `1px solid ${theme.primary}` : `1px solid ${theme.borderLight}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                        flexShrink: 0,
                      }}
                    >
                      {store.store_logo_url ? (
                        <img
                          src={store.store_logo_url}
                          alt={store.store_title}
                          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                        />
                      ) : (
                        <span style={{ fontSize: '1rem', fontWeight: 800, color: isBanned ? 'var(--status-danger-text, var(--status-closed-text, #b91c1c))' : 'var(--primary-strong, var(--primary))' }}>
                          {(store.store_title || store.slug || 'K').charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.38rem', minWidth: 0, flexWrap: 'wrap' }}>
                        <h4
                          style={{
                            margin: 0,
                            fontSize: '0.9rem',
                            fontWeight: 700,
                            color: isBanned ? theme.textMuted : theme.textPrimary,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            maxWidth: '100%',
                          }}
                        >
                          {store.store_title || store.slug}
                        </h4>

                        {/* Plan Badge */}
                        <span
                          style={{
                            fontSize: '0.6rem',
                            fontWeight: 800,
                            padding: '0.1rem 0.42rem',
                            borderRadius: '4px',
                            backgroundColor: store.plan === 'pro_business'
                              ? 'rgba(245, 158, 11, 0.15)'
                              : store.plan === 'pro_starter'
                                ? 'rgba(56, 189, 248, 0.15)'
                                : (theme.isLight ? 'rgba(0, 0, 0, 0.06)' : 'rgba(255, 255, 255, 0.08)'),
                            color: store.plan === 'pro_business'
                              ? (theme.isLight ? '#92400e' : '#fcd34d')
                              : store.plan === 'pro_starter'
                                ? (theme.isLight ? '#0369a1' : '#7dd3fc')
                                : theme.textMuted,
                            border: `1px solid ${theme.borderLight}`,
                            textTransform: 'uppercase',
                            flexShrink: 0,
                          }}
                        >
                          {store.plan === 'pro_business' ? 'Bisnis' : store.plan === 'pro_starter' ? 'Starter' : 'Gratis'}
                        </span>

                        {isBanned && (
                          <span style={{ fontSize: '0.6rem', fontWeight: 800, color: 'var(--status-danger-text, var(--status-closed-text, #b91c1c))', backgroundColor: 'rgba(239, 68, 68, 0.15)', padding: '0.1rem 0.38rem', borderRadius: '4px' }}>
                            DIBLOKIR
                          </span>
                        )}

                        {isSuspended && (
                          <span style={{ fontSize: '0.6rem', fontWeight: 800, color: 'var(--status-warning-text, #92400e)', backgroundColor: 'rgba(245, 158, 11, 0.15)', padding: '0.1rem 0.38rem', borderRadius: '4px' }}>
                            DIBEKUKAN
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.18rem', fontSize: '0.72rem', color: theme.textMuted, minWidth: 0 }}>
                        <span style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', color: theme.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: '0 1 auto', minWidth: 0 }}>
                          /{store.slug}
                        </span>
                        <span style={{ opacity: 0.45, flexShrink: 0 }}>•</span>
                        <span style={{ whiteSpace: 'nowrap', flexShrink: 0, fontWeight: 600, color: theme.textSecondary }}>
                          {Number(store.item_count ?? (store as any).products_count ?? (store as any).product_count ?? (store as any).total_items ?? (store as any).total_products ?? 0)} Item
                        </span>
                      </div>
                    </div>
                  </div>

                  <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center' }}>
                    {isBanned ? (
                      <span style={{ fontSize: '0.72rem', color: theme.textMuted, paddingRight: '0.35rem' }}>
                        Ditutup
                      </span>
                    ) : isSuspended ? (
                      <button
                        type="button"
                        disabled={isSwitching}
                        style={{
                          minHeight: '38px',
                          padding: '0.4rem 0.72rem',
                          borderRadius: '0.58rem',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          cursor: 'pointer',
                          backgroundColor: 'rgba(245, 158, 11, 0.15)',
                          color: 'var(--status-warning-text, #92400e)',
                          border: '1px solid rgba(245, 158, 11, 0.35)',
                        }}
                      >
                        <AlertTriangle size={12} />
                        <span>Banding</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isSwitching}
                        aria-label={isCurrent ? `Katalog ${store.store_title || store.slug} aktif` : `Buka katalog ${store.store_title || store.slug}`}
                        style={{
                          width: '40px',
                          height: '40px',
                          padding: 0,
                          borderRadius: '999px',
                          border: 'none',
                          backgroundColor: 'transparent',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          color: isCurrent ? '#ffffff' : theme.textMuted,
                        }}
                      >
                        {isSwitching ? (
                          <RefreshCw size={15} className="animate-spin" style={{ color: 'var(--primary-strong, var(--primary))' }} />
                        ) : isCurrent ? (
                          <span
                            style={{
                              width: '28px',
                              height: '28px',
                              borderRadius: '999px',
                              backgroundColor: '#1d4ed8',
                              backgroundImage: theme.headerGradient,
                              color: '#ffffff',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              boxShadow: `0 3px 10px ${theme.primaryGlow}`,
                            }}
                          >
                            <Check size={15} strokeWidth={2.75} />
                          </span>
                        ) : (
                          <ChevronRight size={19} strokeWidth={2.1} />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {filteredBannedStores.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.25rem' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#e11d48', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Katalog Diblokir Permanen ({filteredBannedStores.length})
              </div>
              {filteredBannedStores.map((bStore) => (
                <div
                  key={`banned-${bStore.id}-${bStore.slug}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedBannedStore(bStore)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedBannedStore(bStore);
                    }
                  }}
                  style={{
                    padding: '0.95rem 1rem',
                    borderRadius: '1rem',
                    border: '1px solid rgba(225, 29, 72, 0.38)',
                    backgroundColor: theme.isLight ? 'rgba(254, 242, 242, 0.72)' : 'rgba(225, 29, 72, 0.08)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '10px',
                        backgroundColor: 'rgba(225, 29, 72, 0.14)',
                        border: '1px solid rgba(225, 29, 72, 0.3)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#e11d48',
                        flexShrink: 0,
                      }}
                    >
                      <Ban size={19} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 800, color: theme.textPrimary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {bStore.store_title || bStore.slug}
                        </h4>
                        <span
                          style={{
                            fontSize: '0.62rem',
                            fontWeight: 800,
                            color: '#ffffff',
                            backgroundColor: '#e11d48',
                            padding: '0.12rem 0.45rem',
                            borderRadius: '4px',
                            letterSpacing: '0.03em',
                          }}
                        >
                          DIBLOKIR PERMANEN
                        </span>
                      </div>
                      <div style={{ fontSize: '0.72rem', color: theme.textMuted, marginTop: '0.2rem', fontFamily: 'monospace' }}>
                        /{bStore.slug} {bStore.case_number ? `• #${bStore.case_number}` : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedBannedStore(bStore);
                    }}
                    style={{
                      minHeight: '44px',
                      padding: '0 0.78rem',
                      borderRadius: '0.6rem',
                      border: '1px solid rgba(225, 29, 72, 0.38)',
                      backgroundColor: theme.isLight ? '#ffffff' : 'rgba(15, 23, 42, 0.7)',
                      color: theme.isLight ? '#be123c' : '#fda4af',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    Penjelasan
                  </button>
                </div>
              ))}
            </div>
          )}

          {filteredStores.length === 0 && filteredBannedStores.length === 0 && (
            <div
              style={{
                textAlign: 'center',
                padding: '2.25rem 1rem',
                borderRadius: '0.85rem',
                backgroundColor: theme.isLight ? 'rgba(0, 0, 0, 0.02)' : 'rgba(255, 255, 255, 0.02)',
                border: `1px dashed ${theme.borderLight}`,
              }}
            >
              <Store size={32} style={{ color: theme.textMuted, margin: '0 auto 0.5rem' }} />
              <div style={{ color: theme.textPrimary, fontSize: '0.85rem', fontWeight: 700 }}>
                {searchQuery ? 'Profil Katalog Tidak Ditemukan' : 'Belum Ada Profil Katalog Aktif'}
              </div>
              <div style={{ color: theme.textMuted, fontSize: '0.75rem', marginTop: '0.2rem' }}>
                {searchQuery ? `Tidak ada katalog yang cocok dengan "${searchQuery}"` : 'Akun Anda tetap aktif dan aman. Daftarkan profil katalog baru di bawah untuk memulai.'}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Sticky Action Bar with Safe-Area Padding Floor (>= 20px) */}
        <div
          data-sheet-footer="true"
          style={{
            padding: '0.85rem 1rem calc(1.25rem + env(safe-area-inset-bottom, 0px))',
            borderTop: `1px solid ${theme.borderLight}`,
            backgroundColor: theme.headerBg,
            boxShadow: theme.isLight ? '0 -2px 10px rgba(0, 0, 0, 0.04)' : 'none',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.55rem',
            flexShrink: 0,
          }}
        >
          {!effectiveCanCreateStore && (
            <div
              role="status"
              style={{
                padding: '0.55rem 0.75rem',
                borderRadius: '0.65rem',
                backgroundColor: theme.isLight ? '#fef2f2' : 'rgba(225, 29, 72, 0.12)',
                border: '1px solid rgba(225, 29, 72, 0.3)',
                color: theme.isLight ? '#9f1239' : '#fda4af',
                fontSize: '0.72rem',
                fontWeight: 600,
                lineHeight: 1.4,
              }}
            >
              Pembuatan katalog baru dinonaktifkan sementara akun tercatat memiliki katalog yang diblokir permanen.
            </div>
          )}
          <button
            type="button"
            disabled={!effectiveCanCreateStore}
            onClick={() => {
              if (!effectiveCanCreateStore) return;
              if (sheetRef.current) {
                const currentH = Math.round(sheetRef.current.getBoundingClientRect().height);
                if (currentH > 0) {
                  setChooserHeightPx(currentH);
                  setAnimatedSheetHeight(currentH);
                }
              }
              onCreateNewStore();
            }}
            style={{
              width: '100%',
              minHeight: '46px',
              padding: '0.75rem',
              borderRadius: '0.75rem',
              fontSize: '0.85rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              cursor: effectiveCanCreateStore ? 'pointer' : 'not-allowed',
              border: 'none',
              backgroundColor: effectiveCanCreateStore ? '#1d4ed8' : (theme.isLight ? '#cbd5e1' : '#334155'),
              backgroundImage: effectiveCanCreateStore ? theme.headerGradient : 'none',
              color: effectiveCanCreateStore ? '#ffffff' : (theme.isLight ? '#64748b' : '#94a3b8'),
              boxShadow: effectiveCanCreateStore ? `0 4px 16px ${theme.primaryGlow}` : 'none',
              opacity: effectiveCanCreateStore ? 1 : 0.72,
              transition: 'all 0.18s ease',
            }}
          >
            <Plus size={16} />
            <span>{effectiveCanCreateStore ? 'Daftarkan Profil Katalog Baru' : 'Pembuatan Katalog Baru Diblokir'}</span>
          </button>

          {canDismiss && (
            <button
              type="button"
              onClick={triggerDismiss}
              style={{
                width: '100%',
                minHeight: '44px',
                padding: '0.65rem 1rem',
                borderRadius: '0.75rem',
                fontSize: '0.82rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.45rem',
                cursor: 'pointer',
                backgroundColor: theme.bgDeep,
                border: `1px solid ${theme.borderLight}`,
                color: theme.textPrimary,
                transition: 'all 0.18s ease',
              }}
            >
              <ArrowLeft size={15} />
              <span>Kembali ke Dashboard</span>
            </button>
          )}
        </div>
            </div>

            {/* Pane 1: Embedded Create Store Form (zero stacked modal/backdrop) */}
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
      </div>
      <MerchantBannedExplanationModal
        store={selectedBannedStore}
        onClose={() => setSelectedBannedStore(null)}
        device="mobile"
        isDark={!theme.isLight}
      />
    </div>
  );
};
