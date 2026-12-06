import React, { useState } from 'react';
import { ExternalLink, Moon, Share2, Sun } from 'lucide-react';

export interface MerchantSidebarUtilityDockProps {
  /** Compact vertical orientation when sidebar/rail is collapsed */
  compact?: boolean;
  /** Ergonomic sizing profile: 'desktop' (38px) or 'tablet' (44px touch target) */
  density?: 'desktop' | 'tablet';
  /** Whether the Share Catalog tab is currently active */
  isShareActive: boolean;
  /** Current Merchant Admin theme polarity */
  isDarkAdmin: boolean;
  /** Open Share & QR Catalog view */
  onOpenShare: () => void;
  /** Open Public Storefront Catalog view */
  onOpenPublicCatalog: () => void;
  /** Toggle Merchant Admin Light / Dark theme (optional) */
  onToggleAdminTheme?: () => void;
}

type DockActionId = 'share' | 'public' | 'theme';

/**
 * Unified, icon-only Sidebar Utility Dock for Desktop & Tablet Merchant Admin.
 * Combines Share Catalog, View Public Catalog, and Admin Light/Dark Theme toggle
 * into a single space-efficient segmented tray.
 */
export const MerchantSidebarUtilityDock: React.FC<MerchantSidebarUtilityDockProps> = ({
  compact = false,
  density = 'desktop',
  isShareActive,
  isDarkAdmin,
  onOpenShare,
  onOpenPublicCatalog,
  onToggleAdminTheme,
}) => {
  const [hoveredId, setHoveredId] = useState<DockActionId | null>(null);

  const isTablet = density === 'tablet';
  const itemHeight = isTablet ? '44px' : (compact ? '36px' : '38px');
  const iconSize = isTablet ? 18 : 17;
  const colCount = onToggleAdminTheme ? 3 : 2;

  const elevatedBg = isDarkAdmin ? 'var(--bg-card-hover)' : 'var(--bg-card)';
  const elevatedShadow = isDarkAdmin
    ? '0 2px 8px rgba(2, 6, 23, 0.45)'
    : '0 1px 3px rgba(15, 23, 42, 0.08), 0 1px 2px rgba(15, 23, 42, 0.04)';

  const getButtonStyle = (id: DockActionId, isActive = false): React.CSSProperties => {
    const isHovered = hoveredId === id;
    const isElevated = isActive || isHovered;
    return {
      width: '100%',
      height: itemHeight,
      minHeight: isTablet ? '44px' : '36px',
      minWidth: compact ? undefined : isTablet ? '44px' : '36px',
      padding: 0,
      borderRadius: '0.52rem',
      border: isActive
        ? '1px solid var(--primary)'
        : isHovered
          ? '1px solid var(--border-hover)'
          : '1px solid transparent',
      backgroundColor: isActive
        ? (isDarkAdmin ? 'var(--primary-soft)' : 'var(--bg-card)')
        : isHovered
          ? elevatedBg
          : 'transparent',
      color: isActive
        ? 'var(--primary)'
        : isHovered
          ? 'var(--text-primary)'
          : 'var(--text-secondary)',
      boxShadow: isElevated ? elevatedShadow : 'none',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      cursor: 'pointer',
      position: 'relative',
      transition: 'background-color 0.16s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease, transform 0.12s ease',
      WebkitTapHighlightColor: 'transparent',
    };
  };

  const themeTitle = isDarkAdmin
    ? 'Beralih ke Mode Terang (Biru Putih)'
    : 'Beralih ke Mode Gelap';

  return (
    <div
      role="toolbar"
      aria-label="Aksi cepat katalog dan tampilan panel admin"
      data-testid="merchant-sidebar-utility-dock"
      data-dock-layout={compact ? 'vertical' : 'horizontal'}
      style={{
        width: '100%',
        display: 'grid',
        gridTemplateColumns: compact ? '1fr' : `repeat(${colCount}, minmax(0, 1fr))`,
        gap: compact ? '3px' : '4px',
        padding: compact ? '3px' : '4px',
        borderRadius: '0.72rem',
        backgroundColor: 'var(--bg-deep)',
        border: '1px solid var(--border-light)',
        boxSizing: 'border-box',
      }}
    >
      <button
        type="button"
        data-testid="sidebar-dock-share"
        onClick={onOpenShare}
        aria-label="Bagikan Katalog"
        aria-pressed={isShareActive}
        title="Bagikan Tautan & QR Code Katalog"
        style={getButtonStyle('share', isShareActive)}
        onMouseEnter={() => setHoveredId('share')}
        onMouseLeave={() => setHoveredId((prev) => (prev === 'share' ? null : prev))}
      >
        <Share2
          size={iconSize}
          strokeWidth={isShareActive ? 2.2 : 1.9}
          style={{
            flexShrink: 0,
            color: isShareActive || hoveredId === 'share' ? 'var(--primary)' : 'currentColor',
          }}
        />
      </button>

      <button
        type="button"
        data-testid="sidebar-dock-public"
        onClick={onOpenPublicCatalog}
        aria-label="Lihat Katalog Publik"
        title="Lihat Katalog Publik Toko"
        style={getButtonStyle('public', false)}
        onMouseEnter={() => setHoveredId('public')}
        onMouseLeave={() => setHoveredId((prev) => (prev === 'public' ? null : prev))}
      >
        <ExternalLink
          size={iconSize}
          strokeWidth={1.9}
          style={{
            flexShrink: 0,
            color: hoveredId === 'public' ? 'var(--primary)' : 'currentColor',
          }}
        />
      </button>

      {onToggleAdminTheme && (
        <button
          type="button"
          data-testid="merchant-admin-theme-toggle"
          onClick={onToggleAdminTheme}
          aria-pressed={isDarkAdmin}
          aria-label={isDarkAdmin ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap'}
          title={themeTitle}
          style={getButtonStyle('theme', false)}
          onMouseEnter={() => setHoveredId('theme')}
          onMouseLeave={() => setHoveredId((prev) => (prev === 'theme' ? null : prev))}
        >
          {isDarkAdmin ? (
            <Sun
              size={iconSize}
              strokeWidth={2}
              style={{ flexShrink: 0, color: '#fbbf24' }}
            />
          ) : (
            <Moon
              size={iconSize}
              strokeWidth={2}
              style={{
                flexShrink: 0,
                color: hoveredId === 'theme' ? 'var(--primary)' : 'var(--text-secondary)',
              }}
            />
          )}
        </button>
      )}
    </div>
  );
};

export default MerchantSidebarUtilityDock;
