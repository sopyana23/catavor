import React, { useState } from 'react';
import {
  LayoutDashboard,
  ShieldCheck,
  Store,
  AlertOctagon,
  LifeBuoy,
  CreditCard,
  Radio,
  Cpu,
  Flame,
  DollarSign,
  Layers,
  Scale,
  History,
  TrendingUp,
  Sun,
  Moon,
  LogOut,
  ChevronRight,
  ChevronLeft,
  KeyRound,
  Image as ImageIcon
} from 'lucide-react';

import { derivePortalCapabilities } from '../utils/rbac';
import { usePlatformBranding, resolveBrandingAssetSrc } from '../../../shared/branding/platformBranding';

export interface TabletRailNavProps {
  activeView: string;
  onSwitchView: (view: string) => void;
  currentUser: any;
  roleBadge: string;
  isDark?: boolean;
  toggleTheme?: () => void;
  onLogout: () => void;
  pendingReportsCount?: number;
  urgentTicketsCount?: number;
  actionRequiredTicketsCount?: number;
}

export const TabletRailNav: React.FC<TabletRailNavProps> = ({
  activeView,
  onSwitchView,
  currentUser,
  roleBadge,
  isDark = false,
  toggleTheme,
  onLogout,
  pendingReportsCount = 0,
  urgentTicketsCount = 0,
  actionRequiredTicketsCount = 0
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const platformBranding = usePlatformBranding({ syncHead: true });
  const railBrandLogo = resolveBrandingAssetSrc(platformBranding, isDark ? 'dark' : 'light');
  const collapsedFaviconLogo = resolveBrandingAssetSrc(platformBranding, 'favicon') || railBrandLogo;

  const caps = derivePortalCapabilities(currentUser);
  const {
    canAccessRBAC,
    canAccessCompliance,
    canAccessSupport,
    canAccessFinance,
    canAccessBroadcast,
    canAccessAutomation,
    canAccessMonetization,
    canManageSystemSettings,
    canAccessMasterData,
    canAccessAudit,
    canAccessMarketIntel,
  } = caps;

  const navItems = [
    { key: 'dashboard', label: 'Ringkasan', icon: LayoutDashboard, visible: true },
    { key: 'staff', label: 'Staf & RBAC', icon: ShieldCheck, visible: canAccessRBAC },
    { key: 'stores', label: 'Direktori Merchant', icon: Store, visible: canAccessCompliance },
    {
      key: 'reports',
      label: 'Kepatuhan & Laporan',
      icon: AlertOctagon,
      badge: pendingReportsCount > 0 ? pendingReportsCount : null,
      badgeColor: '#ef4444',
      visible: canAccessCompliance
    },
    {
      key: 'support',
      label: 'Bantuan CS',
      icon: LifeBuoy,
      badge: (urgentTicketsCount + actionRequiredTicketsCount) > 0 ? (urgentTicketsCount + actionRequiredTicketsCount) : null,
      badgeColor: '#f59e0b',
      visible: canAccessSupport
    },
    { key: 'finance', label: 'Keuangan & Billing', icon: CreditCard, visible: canAccessFinance },
    { key: 'broadcast', label: 'Siaran Broadcast', icon: Radio, visible: canAccessBroadcast },
    { key: 'automation', label: 'Mesin Otomatisasi', icon: Cpu, visible: canAccessAutomation },
    { key: 'market_intel', label: 'Riset Pasar B2B', icon: TrendingUp, visible: canAccessMarketIntel },
    { key: 'monetization', label: 'Monetisasi & Iklan', icon: DollarSign, visible: canAccessMonetization },
    { key: 'policies', label: 'Kebijakan & Legalitas', icon: Scale, visible: canManageSystemSettings },
    { key: 'branding', label: 'Branding & Logo Platform', icon: ImageIcon, visible: canAccessMasterData || canManageSystemSettings },
    { key: 'master-data', label: 'Master Data', icon: Layers, visible: canAccessMasterData },
    { key: 'audit', label: 'Audit Trail', icon: History, visible: canAccessAudit },
    { key: 'security', label: 'Keamanan & Sesi', icon: KeyRound, visible: true },
  ];

  const visibleNavItems = navItems.filter(item => item.visible !== false);

  return (
    <aside
      style={{
        width: isExpanded ? '240px' : '74px',
        height: '100vh',
        backgroundColor: 'var(--bg-card)',
        borderRight: '1px solid var(--border-light)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        transition: 'width 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
        zIndex: 100,
        flexShrink: 0,
        position: 'relative'
      }}
    >
      {/* Top Header / Branding */}
      <div>
        <div style={{
          height: '64px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: isExpanded ? 'space-between' : 'center',
          padding: isExpanded ? '0 1rem' : '0',
          borderBottom: '1px solid var(--border-light)'
        }}>
          {isExpanded ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', overflow: 'hidden' }}>
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '0.65rem',
                  backgroundColor: railBrandLogo ? (isDark ? 'rgba(255, 255, 255, 0.06)' : '#ffffff') : 'rgba(16, 185, 129, 0.15)',
                  border: railBrandLogo ? '1px solid var(--border-light)' : '1px solid rgba(16, 185, 129, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#10b981',
                  fontWeight: 800,
                  fontSize: '1.05rem',
                  overflow: 'hidden',
                  padding: railBrandLogo ? '3px' : 0,
                  flexShrink: 0
                }}>
                  {railBrandLogo ? (
                    <img
                      src={railBrandLogo}
                      alt={platformBranding.siteTitle || 'Catavor'}
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    />
                  ) : 'C'}
                </div>
                <div style={{ overflow: 'hidden', whiteSpace: 'nowrap' }}>
                  <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
                    Catavor Tablet
                  </div>
                  <div style={{ fontSize: '0.7rem', color: '#10b981', fontWeight: 600 }}>
                    Console Pengelola
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsExpanded(false)}
                title="Ciutkan Menu"
                style={{
                  width: '44px',
                  height: '44px',
                  minWidth: '44px',
                  minHeight: '44px',
                  borderRadius: '0.5rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'transparent',
                  color: 'var(--text-muted)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0
                }}
              >
                <ChevronLeft size={16} />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setIsExpanded(true)}
              title="Perluas Menu Navigasi"
              style={{
                width: '44px',
                height: '44px',
                minWidth: '44px',
                minHeight: '44px',
                borderRadius: '0.65rem',
                backgroundColor: collapsedFaviconLogo ? (isDark ? 'rgba(255, 255, 255, 0.06)' : '#ffffff') : 'rgba(16, 185, 129, 0.15)',
                border: collapsedFaviconLogo ? '1px solid var(--border-light)' : '1px solid rgba(16, 185, 129, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#10b981',
                fontWeight: 800,
                fontSize: '1.05rem',
                overflow: 'hidden',
                padding: collapsedFaviconLogo ? '4px' : 0,
                cursor: 'pointer',
                position: 'relative'
              }}
            >
              {collapsedFaviconLogo ? (
                <img
                  src={collapsedFaviconLogo}
                  alt={platformBranding.siteTitle || 'Catavor'}
                  style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                />
              ) : 'C'}
              <span style={{
                position: 'absolute',
                bottom: '-2px',
                right: '-2px',
                backgroundColor: 'var(--bg-card)',
                borderRadius: '50%',
                border: '1px solid var(--border-light)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '14px',
                height: '14px',
                color: 'var(--text-muted)'
              }}>
                <ChevronRight size={10} />
              </span>
            </button>
          )}
        </div>

        {/* Navigation List */}
        <nav style={{ padding: '0.75rem 0.5rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.key || (item.key === 'staff' && activeView === 'rbac') || (item.key === 'master-data' && activeView === 'master_data');
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onSwitchView(item.key)}
                title={item.label}
                style={{
                  position: 'relative',
                  width: '100%',
                  height: '46px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  padding: isExpanded ? '0 0.85rem' : '0',
                  justifyContent: isExpanded ? 'flex-start' : 'center',
                  borderRadius: '0.65rem',
                  border: isActive ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid transparent',
                  backgroundColor: isActive ? 'rgba(16, 185, 129, 0.12)' : 'transparent',
                  color: isActive ? '#10b981' : 'var(--text-secondary)',
                  cursor: 'pointer',
                  fontWeight: isActive ? 600 : 500,
                  fontSize: '0.85rem',
                  transition: 'all 0.15s ease',
                  overflow: 'hidden',
                  whiteSpace: 'nowrap'
                }}
              >
                <Icon size={20} strokeWidth={isActive ? 2.2 : 1.75} style={{ flexShrink: 0 }} />
                {isExpanded && <span>{item.label}</span>}

                {/* Badge Indicator */}
                {Boolean(item.badge && item.badge > 0) && (
                  <span style={{
                    position: isExpanded ? 'static' : 'absolute',
                    top: isExpanded ? 'auto' : '6px',
                    right: isExpanded ? 'auto' : '10px',
                    marginLeft: isExpanded ? 'auto' : '0',
                    minWidth: '18px',
                    height: '18px',
                    borderRadius: '999px',
                    backgroundColor: item.badgeColor || '#ef4444',
                    color: '#ffffff',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0 4px'
                  }}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Actions: Theme, User Profile, Logout */}
      <div style={{
        padding: '0.75rem 0.5rem',
        borderTop: '1px solid var(--border-light)',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.4rem'
      }}>
        {toggleTheme && (
          <button
            type="button"
            onClick={toggleTheme}
            title={isDark ? 'Beralih ke Terang' : 'Beralih ke Gelap'}
            style={{
              width: '100%',
              height: '44px',
              minHeight: '44px',
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              padding: isExpanded ? '0 0.85rem' : '0',
              justifyContent: isExpanded ? 'flex-start' : 'center',
              borderRadius: '0.65rem',
              border: '1px solid var(--border-light)',
              backgroundColor: 'transparent',
              color: 'var(--text-secondary)',
              cursor: 'pointer'
            }}
          >
            {isDark ? <Sun size={18} style={{ flexShrink: 0 }} /> : <Moon size={18} style={{ flexShrink: 0 }} />}
            {isExpanded && <span>{isDark ? 'Mode Terang' : 'Mode Gelap'}</span>}
          </button>
        )}

        <button
          type="button"
          onClick={onLogout}
          title="Keluar Akun"
          style={{
            width: '100%',
            height: '44px',
            minHeight: '44px',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            padding: isExpanded ? '0 0.85rem' : '0',
            justifyContent: isExpanded ? 'flex-start' : 'center',
            borderRadius: '0.65rem',
            border: '1px solid rgba(239, 68, 68, 0.2)',
            backgroundColor: 'rgba(239, 68, 68, 0.08)',
            color: '#ef4444',
            cursor: 'pointer',
            fontWeight: 600
          }}
        >
          <LogOut size={18} style={{ flexShrink: 0 }} />
          {isExpanded && <span>Keluar Portal</span>}
        </button>
      </div>
    </aside>
  );
};
