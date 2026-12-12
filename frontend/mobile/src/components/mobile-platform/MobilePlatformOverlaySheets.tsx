import { LayoutDashboard, ChevronRight, Sun, Moon, LogOut, Layers, Check, Zap, QrCode, Tag, CreditCard, AlertTriangle, Copy, MessageSquare, Store, ExternalLink, RefreshCw, Eye, XCircle, CheckCircle2, RotateCcw, AlertCircle, Search, Activity, SlidersHorizontal, ShieldAlert, Package, Trash2, Database, Lock, Globe, X } from 'lucide-react';
import React from 'react';
import { hasClientSessionMarker, COOKIE_SESSION_MARKER } from '../../../../shared/auth/cookieSession';
import { UninitializedGatewayOrderNotice, GatewaySyncFeedbackBanner } from '../../../../shared/finance/GatewayCheckoutExperience';
import { AuthenticatedProofImage } from '../../../../shared/finance/AuthenticatedProofImage';
import { MobileCustomSelect, MobileSheetStack } from '../MobileCustomSelect';
import { SUPPORT_TEMPLATE_CATEGORIES } from '../../../../shared/support/supportHelpers';
import { resolveStoreDisplayWhatsApp } from '../../../../shared/whatsapp/quickStoreWhatsApp';
import { ImpactConfirmDialog } from '../../../../shared/admin/ImpactConfirmDialog';

const DocumentPreviewModal = React.lazy(() => import('../DocumentPreviewModal').then((m) => ({ default: m.DocumentPreviewModal })));

export interface MobilePlatformOverlaySheetsProps {
  ctx: Record<string, any>;
}

export const MobilePlatformOverlaySheets: React.FC<MobilePlatformOverlaySheetsProps> = ({ ctx }) => {
  const {
    activeFilterModal,
    activeView,
    adminSyncFeedback,
    availableCategories,
    availablePriorities,
    bannedConfirmAcknowledged,
    bannedConfirmDragY,
    bannedConfirmModalReport,
    canManageFinance,
    cannedTemplates,
    crudDropdownPicker,
    currentUser,
    dashboardModuleGroups,
    describeSubscriptionOrder,
    docPreview,
    dropdownDragY,
    editingTemplate,
    executeResetRekberDefaults,
    filterSearchQuery,
    filterSheetDragY,
    handleApplyTemplate,
    handleBannedConfirmDragEnd,
    handleBannedConfirmDragMove,
    handleBannedConfirmDragStart,
    handleDismissBannedConfirmModal,
    handleDropdownDragEnd,
    handleDropdownDragMove,
    handleDropdownDragStart,
    handleFilterSheetDragEnd,
    handleFilterSheetDragMove,
    handleFilterSheetDragStart,
    handleNavigateToTemplatesMaster,
    handleProofSheetDragEnd,
    handleProofSheetDragMove,
    handleProofSheetDragStart,
    handleSaveTemplate,
    handleStatusSheetDragEnd,
    handleStatusSheetDragMove,
    handleStatusSheetDragStart,
    handleSwitchView,
    handleSyncOrderWithAulaa,
    handleTemplateFormDragEnd,
    handleTemplateFormDragMove,
    handleTemplateFormDragStart,
    handleTemplateSheetDragEnd,
    handleTemplateSheetDragMove,
    handleTemplateSheetDragStart,
    handleTouchEnd,
    handleTouchMove,
    handleTouchStart,
    handleUpdateOrderStatus,
    handleUpdateReportStatus,
    handleUpdateTicketStatus,
    handleHeaderMenuItemClick,
    headerConfig,
    isBannedConfirmDragging,
    isDark,
    isDraggingSheet,
    isDropdownDragging,
    isFilterSheetDragging,
    isProofSheetDragging,
    isResetRekberDragging,
    isStatusSheetDragging,
    isSubmittingModeration,
    isTemplateFormDragging,
    isTemplateSheetDragging,
    loadingTemplates,
    moderationAction,
    moderationModalReport,
    moderationNotes,
    moderationOfficialReason,
    moderationStatus,
    moderationSuspendDays,
    onLogout,
    openAttachmentLightbox,
    orderConfirmBusy,
    pendingOrderConfirm,
    proofSheetDragY,
    rejectReasonInput,
    rejectingOrder,
    resetRekberSheetDragY,
    resetRekberStartYRef,
    savingSettings,
    savingTemplate,
    selectedProofOrder,
    selectedTicket,
    setActiveFilterModal,
    setAdminSyncFeedback,
    setBannedConfirmAcknowledged,
    setCrudDropdownPicker,
    setDocPreview,
    setFilterSearchQuery,
    setIsResetRekberDragging,
    setOrderConfirmBusy,
    setPendingOrderConfirm,
    setRejectReasonInput,
    setRejectingOrder,
    setResetRekberSheetDragY,
    setSelectedProofOrder,
    setSheetDragY,
    setShowFooterStatusMenu,
    setShowOptionsMenu,
    setShowResetRekberConfirmModal,
    setShowTemplateFormModal,
    setShowTemplateModal,
    setStatusSheetDragY,
    setTemplateCategoryFilter,
    setTemplateForm,
    setTemplateFormDragY,
    setTemplateSearchQuery,
    setTemplateSheetDragY,
    setTicketCategoryFilter,
    setTicketPriorityFilter,
    sheetDragY,
    showFooterStatusMenu,
    showModerationConfirmModal,
    showOptionsMenu,
    showResetRekberConfirmModal,
    showTemplateFormModal,
    showTemplateModal,
    showToast,
    statusSheetDragY,
    syncingOrderId,
    templateCategoryFilter,
    templateForm,
    templateFormDragY,
    templateSearchQuery,
    templateSheetDragY,
    theme,
    ticketCategoryFilter,
    ticketPriorityFilter,
    tickets,
    toggleTheme,
    token,
  } = ctx;

  return (
    <>
{showOptionsMenu && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 999999,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            animation: 'fadeIn 0.2s ease-out'
          }}
          onClick={() => {
            setShowOptionsMenu(false);
            setSheetDragY(0);
          }}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onMouseMove={handleTouchMove}
          onMouseUp={handleTouchEnd}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={headerConfig.title || 'Opsi Modul'}
            data-mobile-bottom-sheet="true"
            style={{
              position: 'relative',
              width: '100%',
              maxWidth: '480px',
              maxHeight: '90dvh',
              backgroundColor: isDark ? '#0f172a' : '#ffffff',
              borderTopLeftRadius: '1.5rem',
              borderTopRightRadius: '1.5rem',
              borderTop: `1px solid ${theme.borderStrong}`,
              padding: '0.65rem 1.25rem calc(1.5rem + env(safe-area-inset-bottom, 0px)) 1.25rem',
              boxShadow: '0 -10px 40px rgba(0,0,0,0.5)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
              overflow: 'visible',
              transform: `translateY(${sheetDragY}px)`,
              transition: isDraggingSheet ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              animation: isDraggingSheet ? 'none' : 'slideUp 0.26s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: '-64px',
                height: '64px',
                backgroundColor: isDark ? '#0f172a' : '#ffffff',
                pointerEvents: 'none'
              }}
            />
            {/* Interactive Drag Handle (Drag Up/Down to Dismiss) */}
            <div
              onTouchStart={handleTouchStart}
              onMouseDown={handleTouchStart}
              style={{
                width: '100%',
                padding: '0.35rem 0 0.65rem 0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: isDraggingSheet ? 'grabbing' : 'grab',
                touchAction: 'none',
                userSelect: 'none'
              }}
            >
              <div style={{
                width: '44px',
                height: '5px',
                borderRadius: '999px',
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.28)' : '#cbd5e1'
              }} />
            </div>

            {/* Header Sheet Title & Subtitle */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '0.45rem', borderBottom: `1px solid ${theme.border}` }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary }}>
                  {headerConfig.title || 'Opsi Modul'}
                </h4>
                <p style={{ margin: 0, fontSize: '0.7rem', color: theme.textSecondary }}>
                  {headerConfig.subtitle || 'Aksi dan utilitas modul'}
                </p>
              </div>
            </div>

            {/* Menu Options List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', maxHeight: '70vh', overflowY: 'auto', overscrollBehavior: 'contain', WebkitOverflowScrolling: 'touch' }}>
              {/* Contextual Action Items */}
              {headerConfig.items.map((item: any) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setShowOptionsMenu(false);
                    if (typeof item.onClick === 'function') {
                      item.onClick();
                    } else {
                      handleHeaderMenuItemClick(item.id);
                    }
                  }}
                  style={{
                    minHeight: '44px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.75rem 0.9rem',
                    borderRadius: '0.9rem',
                    backgroundColor: item.variant === 'danger'
                      ? (isDark ? 'rgba(239, 68, 68, 0.1)' : 'rgba(239, 68, 68, 0.06)')
                      : theme.cardAlt,
                    border: item.variant === 'danger'
                      ? (isDark ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid rgba(239, 68, 68, 0.2)')
                      : `1px solid ${theme.border}`,
                    color: item.variant === 'danger' ? (isDark ? '#fca5a5' : '#b91c1c') : theme.textPrimary,
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                    <div style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '0.7rem',
                      backgroundColor: item.iconBg || (isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(56, 189, 248, 0.1)'),
                      color: item.iconColor || (isDark ? '#38bdf8' : '#0369a1'),
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      {item.icon}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.84rem', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {item.label}
                      </div>
                      {item.description && (
                        <div style={{ fontSize: '0.68rem', color: item.variant === 'danger' ? (isDark ? '#fca5a5' : '#b91c1c') : theme.textSecondary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {item.description}
                        </div>
                      )}
                    </div>
                  </div>
                  {item.badge && (
                    <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '0.2rem 0.5rem', borderRadius: '999px', backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(3, 105, 161, 0.1)', color: isDark ? '#38bdf8' : '#0369a1', flexShrink: 0 }}>
                      {item.badge}
                    </span>
                  )}
                </button>
              ))}

              {/* Quick Module Switcher (4 Categorical Groups) */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0.45rem 0 0.15rem 0' }}>
                <div style={{ height: '1px', flex: 1, backgroundColor: theme.border }} />
                <span style={{ fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.05em', color: theme.textMuted, textTransform: 'uppercase' }}>
                  Navigasi Cepat Modul
                </span>
                <div style={{ height: '1px', flex: 1, backgroundColor: theme.border }} />
              </div>

              {activeView !== 'dashboard' && (
                <button
                  type="button"
                  onClick={() => {
                    setShowOptionsMenu(false);
                    handleSwitchView('dashboard');
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    minHeight: '44px',
                    padding: '0.55rem 0.85rem',
                    borderRadius: '0.8rem',
                    backgroundColor: isDark ? 'rgba(16, 185, 129, 0.12)' : 'rgba(16, 185, 129, 0.08)',
                    border: '1px solid rgba(16, 185, 129, 0.3)',
                    color: isDark ? '#34d399' : '#047857',
                    cursor: 'pointer',
                    textAlign: 'left',
                    fontSize: '0.78rem',
                    fontWeight: 800
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                    <LayoutDashboard size={15} />
                    <span>Ringkasan Dashboard</span>
                  </span>
                  <ChevronRight size={14} />
                </button>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {dashboardModuleGroups.map((group: any) => (
                  <div key={`sheet-group-${group.id}`} style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                    <span style={{ fontSize: '0.62rem', fontWeight: 800, color: theme.textMuted, textTransform: 'uppercase', letterSpacing: '0.05em', paddingLeft: '0.2rem' }}>
                      {group.label}
                    </span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.4rem' }}>
                      {group.items.map((mod: any) => {
                        const isActiveMod = activeView === mod.id;
                        return (
                          <button
                            key={`sheet-mod-${mod.id}`}
                            type="button"
                            onClick={() => {
                              setShowOptionsMenu(false);
                              handleSwitchView(mod.id);
                            }}
                            style={{
                              minHeight: '44px',
                              padding: '0.45rem 0.65rem',
                              borderRadius: '0.75rem',
                              backgroundColor: isActiveMod ? mod.bg : theme.cardAlt,
                              border: `1px solid ${isActiveMod ? mod.color : theme.border}`,
                              color: isActiveMod ? mod.color : theme.textPrimary,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '0.35rem',
                              cursor: 'pointer',
                              textAlign: 'left',
                              minWidth: 0
                            }}
                          >
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
                              <span style={{ color: mod.color, display: 'inline-flex', flexShrink: 0 }}>{mod.icon}</span>
                              <span style={{ fontSize: '0.72rem', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {mod.title}
                              </span>
                            </span>
                            {mod.badge > 0 && (
                              <span style={{
                                padding: '0.1rem 0.35rem',
                                borderRadius: '999px',
                                backgroundColor: '#dc2626',
                                color: '#ffffff',
                                fontSize: '0.58rem',
                                fontWeight: 800,
                                flexShrink: 0
                              }}>
                                {mod.badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Global Utilities Divider & Items */}
              {headerConfig.includeGlobalUtilities !== false && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0.4rem 0 0.1rem 0' }}>
                    <div style={{ height: '1px', flex: 1, backgroundColor: theme.border }} />
                    <span style={{ fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.05em', color: theme.textMuted, textTransform: 'uppercase' }}>
                      Utilitas Eksekutif
                    </span>
                    <div style={{ height: '1px', flex: 1, backgroundColor: theme.border }} />
                  </div>

                  {/* Toggle Theme Mode */}
                  <button
                    type="button"
                    onClick={() => {
                      toggleTheme();
                      setShowOptionsMenu(false);
                      showToast(`Tema dialihkan ke mode ${isDark ? 'terang' : 'gelap'}`, 'info');
                    }}
                    style={{
                      minHeight: '44px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.75rem 0.9rem',
                      borderRadius: '0.9rem',
                      backgroundColor: theme.cardAlt,
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '0.7rem',
                        backgroundColor: isDark ? 'rgba(250, 204, 21, 0.15)' : 'rgba(250, 204, 21, 0.1)',
                        color: isDark ? '#fbbf24' : '#92400e',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        {isDark ? <Sun size={18} /> : <Moon size={18} />}
                      </div>
                      <div>
                        <div style={{ fontSize: '0.84rem', fontWeight: 800 }}>
                          {isDark ? 'Mode Terang (Light Mode)' : 'Mode Gelap (Dark Mode)'}
                        </div>
                        <div style={{ fontSize: '0.68rem', color: theme.textSecondary }}>
                          Ubah tampilan visual panel admin
                        </div>
                      </div>
                    </div>
                    <span style={{ fontSize: '0.7rem', fontWeight: 700, color: isDark ? '#38bdf8' : '#0369a1' }}>Ganti</span>
                  </button>

                  {/* Logout Action */}
                  {onLogout && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowOptionsMenu(false);
                        onLogout();
                      }}
                      style={{
                        minHeight: '44px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.75rem 0.9rem',
                        borderRadius: '0.9rem',
                        backgroundColor: isDark ? 'rgba(239, 68, 68, 0.1)' : 'rgba(239, 68, 68, 0.06)',
                        border: isDark ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid rgba(239, 68, 68, 0.2)',
                        color: isDark ? '#fca5a5' : '#b91c1c',
                        cursor: 'pointer',
                        textAlign: 'left'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '0.7rem',
                          backgroundColor: 'rgba(239, 68, 68, 0.15)',
                          color: isDark ? '#fca5a5' : '#b91c1c',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}>
                          <LogOut size={18} />
                        </div>
                        <div>
                          <div style={{ fontSize: '0.84rem', fontWeight: 800, color: isDark ? '#fca5a5' : '#b91c1c' }}>Keluar Akun Admin</div>
                          <div style={{ fontSize: '0.68rem', color: theme.textMuted }}>
                            Akhiri sesi pengelolaan platform
                          </div>
                        </div>
                      </div>
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, color: isDark ? '#fca5a5' : '#b91c1c' }}>Keluar</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

{docPreview && docPreview.isOpen && (
        <React.Suspense fallback={null}><DocumentPreviewModal
          data={docPreview}
          onClose={() => setDocPreview(null)}
          token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
        /></React.Suspense>
      )}

{crudDropdownPicker && (
        <div
          className="bottom-sheet-backdrop"
          style={{
            zIndex: 11000,
            backgroundColor: isDark ? 'rgba(0, 0, 0, 0.75)' : 'rgba(15, 23, 42, 0.5)',
            backdropFilter: 'blur(4px)'
          }}
          onClick={() => setCrudDropdownPicker(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={crudDropdownPicker.title || 'Pilih Opsi'}
            data-mobile-bottom-sheet="true"
            className={`bottom-sheet-content ${isDropdownDragging ? 'is-dragging' : ''}`}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              backgroundColor: theme.surface,
              borderColor: theme.border,
              color: theme.textPrimary,
              borderTopLeftRadius: '1.5rem',
              borderTopRightRadius: '1.5rem',
              maxHeight: '90dvh',
              overflow: 'visible',
              transform: `translateY(${dropdownDragY}px)`,
              transition: isDropdownDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: '-64px',
                height: '64px',
                backgroundColor: theme.surface,
                pointerEvents: 'none'
              }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, maxHeight: '90dvh', overflow: 'hidden', borderTopLeftRadius: '1.5rem', borderTopRightRadius: '1.5rem' }}>
            {/* Smooth Drag Handle Bar */}
            <div
              className="bottom-sheet-handle-bar"
              style={{ touchAction: 'none' }}
              onTouchStart={(e) => handleDropdownDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleDropdownDragMove(e.touches[0].clientY)}
              onTouchEnd={handleDropdownDragEnd}
              onMouseDown={(e) => handleDropdownDragStart(e.clientY)}
              onMouseMove={(e) => handleDropdownDragMove(e.clientY)}
              onMouseUp={handleDropdownDragEnd}
            >
              <div className="bottom-sheet-handle" style={{ backgroundColor: theme.borderStrong }} />
            </div>

            {/* Header (No Close X button as per design spec - dismiss by drag, click outside, or selection) */}
            <div
              className="bottom-sheet-header"
              onTouchStart={(e) => handleDropdownDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleDropdownDragMove(e.touches[0].clientY)}
              onTouchEnd={handleDropdownDragEnd}
              onMouseDown={(e) => handleDropdownDragStart(e.clientY)}
              onMouseMove={(e) => handleDropdownDragMove(e.clientY)}
              onMouseUp={handleDropdownDragEnd}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: `1px solid ${theme.border}`, padding: '0.5rem 1rem 0.75rem', touchAction: 'none' }}
            >
              <div className="bottom-sheet-title-box">
                {crudDropdownPicker.icon ? (
                  <crudDropdownPicker.icon size={18} style={{ color: isDark ? '#fbbf24' : '#92400e', flexShrink: 0 }} />
                ) : (
                  <Layers size={18} style={{ color: isDark ? '#fbbf24' : '#92400e', flexShrink: 0 }} />
                )}
                <div>
                  <h3 className="bottom-sheet-title" style={{ color: theme.textPrimary }}>{crudDropdownPicker.title}</h3>
                  {crudDropdownPicker.subtitle && (
                    <span style={{ fontSize: '0.68rem', color: theme.textSecondary, fontWeight: 500 }}>
                      {crudDropdownPicker.subtitle}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="bottom-sheet-scrollable-body" style={{ maxHeight: '60vh', overflowY: 'auto', overscrollBehavior: 'contain', WebkitOverflowScrolling: 'touch', padding: '0.5rem 1rem calc(1.25rem + env(safe-area-inset-bottom, 0px))' }}>
              {crudDropdownPicker.options.map((opt: any) => {
                const isSelected = crudDropdownPicker.selectedValue === opt.value;
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    className={`bottom-sheet-item ${isSelected ? 'active' : ''}`}
                    style={{
                      minHeight: '44px',
                      backgroundColor: isSelected
                        ? (isDark ? 'rgba(245, 158, 11, 0.14)' : 'rgba(245, 158, 11, 0.08)')
                        : opt.isAction
                          ? (isDark ? 'rgba(245, 158, 11, 0.08)' : 'rgba(245, 158, 11, 0.04)')
                          : (isDark ? 'rgba(255,255,255,0.02)' : '#ffffff'),
                      borderColor: isSelected
                        ? (isDark ? '#fbbf24' : '#b45309')
                        : opt.isAction
                          ? (isDark ? '#fbbf24' : '#b45309')
                          : theme.border,
                      borderStyle: opt.isAction ? 'dashed' : 'solid',
                      color: theme.textPrimary,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      width: '100%',
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.85rem',
                      padding: '0.85rem 1rem',
                      borderRadius: '0.85rem',
                      marginBottom: '0.6rem'
                    }}
                    onClick={() => {
                      crudDropdownPicker.onSelect(opt.value);
                      setCrudDropdownPicker(null);
                    }}
                  >
                    <div className="bottom-sheet-item-left" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: 0 }}>
                      {opt.icon && (
                        <div style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '0.6rem',
                          backgroundColor: isSelected ? 'rgba(245, 158, 11, 0.2)' : (isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)'),
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: isSelected ? (isDark ? '#fbbf24' : '#92400e') : theme.textSecondary,
                          flexShrink: 0
                        }}>
                          <opt.icon size={16} />
                        </div>
                      )}
                      <div className="bottom-sheet-item-col" style={{ display: 'flex', flexDirection: 'column', textAlign: 'left', flex: 1, minWidth: 0, gap: '0.2rem' }}>
                        <span className="bottom-sheet-item-name" style={{
                          color: opt.isAction ? (isDark ? '#fbbf24' : '#92400e') : (isSelected ? (isDark ? '#fbbf24' : '#92400e') : theme.textPrimary),
                          fontWeight: isSelected || opt.isAction ? 800 : 700,
                          fontSize: '0.88rem',
                          lineHeight: 1.35,
                          whiteSpace: 'normal',
                          overflow: 'visible',
                          textOverflow: 'clip',
                          wordBreak: 'break-word'
                        }}>
                          {opt.label}
                        </span>
                        {opt.desc && (
                          <span className="bottom-sheet-item-desc" style={{
                            color: theme.textSecondary,
                            fontSize: '0.74rem',
                            lineHeight: 1.4,
                            whiteSpace: 'normal',
                            wordBreak: 'break-word'
                          }}>
                            {opt.desc}
                          </span>
                        )}
                      </div>
                      {opt.badge && (
                        <span
                          className="bottom-sheet-item-badge"
                          style={{
                            backgroundColor: opt.badgeColor ? `${opt.badgeColor}22` : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)'),
                            color: opt.badgeColor || theme.textSecondary,
                            border: `1px solid ${opt.badgeColor ? `${opt.badgeColor}44` : theme.border}`,
                            fontSize: '0.65rem',
                            padding: '0.12rem 0.45rem',
                            borderRadius: '999px',
                            fontWeight: 700,
                            flexShrink: 0
                          }}
                        >
                          {opt.badge}
                        </span>
                      )}
                    </div>
                    <div
                      className={`bottom-sheet-radio ${isSelected ? 'selected' : ''}`}
                      style={{
                        width: '20px',
                        height: '20px',
                        borderRadius: '50%',
                        border: `2px solid ${isSelected ? '#b45309' : theme.borderStrong}`,
                        backgroundColor: isSelected ? '#b45309' : 'transparent',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}
                    >
                      {isSelected && (
                        <Check size={12} strokeWidth={3.5} style={{ color: '#ffffff' }} />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
            </div>
          </div>
        </div>
      )}

{selectedProofOrder && (() => {
        const d = describeSubscriptionOrder(selectedProofOrder);
        const statusColor = d.isPaid ? (isDark ? '#34d399' : '#047857') : d.isPending ? (isDark ? '#fbbf24' : '#92400e') : (isDark ? '#fca5a5' : '#b91c1c');
        const statusBg = d.isPaid ? 'rgba(16, 185, 129, 0.14)' : d.isPending ? 'rgba(245, 158, 11, 0.14)' : 'rgba(239, 68, 68, 0.14)';
        const configAccent = d.isAulaaGateway ? (isDark ? '#34d399' : '#047857') : d.isManualQRIS ? (isDark ? '#38bdf8' : '#0369a1') : d.isFreeCoupon ? (isDark ? '#d8b4fe' : '#7e22ce') : (isDark ? '#93c5fd' : '#1d4ed8');
        const resolvedWa = resolveStoreDisplayWhatsApp(d.senderPhoneRaw || d.senderPhone);
        const cleanWaPhone = resolvedWa?.cleanDigits || '';
        const displayWaPhone = resolvedWa?.displayText || '';

        return (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            backgroundColor: theme.modalOverlay,
            backdropFilter: 'blur(8px)',
            zIndex: 99999,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'flex-end'
          }} onClick={() => setSelectedProofOrder(null)}>
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Detail Transaksi #${d.orderNumber}`}
              data-mobile-bottom-sheet="true"
              onClick={e => e.stopPropagation()}
              style={{
                position: 'relative',
                maxWidth: '520px',
                width: '100%',
                maxHeight: '90dvh',
                backgroundColor: theme.modalBg,
                borderTopLeftRadius: '1.5rem',
                borderTopRightRadius: '1.5rem',
                border: `1px solid ${theme.borderStrong}`,
                borderBottom: 'none',
                boxShadow: theme.shadow,
                display: 'flex',
                flexDirection: 'column',
                overflow: 'visible',
                transform: `translateY(${proofSheetDragY}px)`,
                transition: isProofSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)'
              }}
            >
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: '-64px',
                  height: '64px',
                  backgroundColor: theme.modalBg,
                  pointerEvents: 'none'
                }}
              />
              <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, maxHeight: '90dvh', overflow: 'hidden', borderTopLeftRadius: '1.5rem', borderTopRightRadius: '1.5rem' }}>
              {/* Drag Handle & Clean Header (No X button per Mobile Native Standard) */}
              <div
                style={{
                  padding: '0.65rem 1.25rem 0.85rem',
                  borderBottom: `1px solid ${theme.border}`,
                  cursor: 'grab',
                  touchAction: 'none',
                  flexShrink: 0
                }}
                onTouchStart={(e) => handleProofSheetDragStart(e.touches[0].clientY)}
                onTouchMove={(e) => handleProofSheetDragMove(e.touches[0].clientY)}
                onTouchEnd={handleProofSheetDragEnd}
                onMouseDown={(e) => handleProofSheetDragStart(e.clientY)}
                onMouseMove={(e) => handleProofSheetDragMove(e.clientY)}
                onMouseUp={handleProofSheetDragEnd}
              >
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.6rem' }}>
                  <div style={{ width: '44px', height: '5px', borderRadius: '3px', backgroundColor: isDark ? 'rgba(255,255,255,0.25)' : '#cbd5e1' }} />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.65rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <div style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '0.65rem',
                      backgroundColor: `${configAccent}20`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: configAccent,
                      flexShrink: 0
                    }}>
                      {d.isAulaaGateway ? <Zap size={18} /> : d.isManualQRIS ? <QrCode size={18} /> : d.isFreeCoupon ? <Tag size={18} /> : <CreditCard size={18} />}
                    </div>
                    <div>
                      <h4 style={{ margin: 0, color: theme.textPrimary, fontSize: '0.94rem', fontWeight: 800 }}>
                        Detail Transaksi #{d.orderNumber}
                      </h4>
                      <span style={{ fontSize: '0.7rem', color: theme.textSecondary }}>
                        {d.configBadgeLabel} &bull; {d.orderTypeLabel}
                      </span>
                    </div>
                  </div>
                  <span style={{
                    fontSize: '0.66rem',
                    fontWeight: 800,
                    padding: '0.2rem 0.6rem',
                    borderRadius: '999px',
                    backgroundColor: statusBg,
                    color: statusColor,
                    whiteSpace: 'nowrap'
                  }}>
                    {d.statusLabel}
                  </span>
                </div>
              </div>

              {/* Scrollable Body Content (5 Structured Parity Sections) */}
              <div style={{
                flex: 1,
                overflowY: 'auto',
                WebkitOverflowScrolling: 'touch',
                overscrollBehavior: 'contain',
                padding: '1rem 1.25rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.95rem'
              }}>
                {/* Rejected Reason Alert */}
                {d.isRejected && d.rejectionReason && (
                  <div style={{
                    padding: '0.75rem 0.9rem',
                    borderRadius: '0.75rem',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    border: '1px solid rgba(239, 68, 68, 0.35)',
                    fontSize: '0.75rem',
                    color: isDark ? '#fca5a5' : '#b91c1c',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.5rem'
                  }}>
                    <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <div>
                      <strong style={{ display: 'block', marginBottom: '0.15rem' }}>Alasan Penolakan:</strong>
                      <span>{d.rejectionReason}</span>
                    </div>
                  </div>
                )}

                {/* SECTION 1: Identitas Invoice & Paket Langganan */}
                <div style={{
                  padding: '0.85rem',
                  borderRadius: '0.85rem',
                  backgroundColor: theme.cardAlt,
                  border: `1px solid ${theme.border}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem',
                  fontSize: '0.74rem'
                }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: 800, color: theme.textMuted, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    1. Identitas Invoice &amp; Paket
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.55rem' }}>
                    <div>
                      <span style={{ color: theme.textSecondary, display: 'block', fontSize: '0.68rem' }}>Nomor Invoice</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <strong style={{ color: theme.textPrimary, fontFamily: 'monospace' }}>#{d.orderNumber}</strong>
                        <button
                          type="button"
                          aria-label="Salin nomor invoice"
                          onClick={() => {
                            navigator.clipboard.writeText(d.orderNumber);
                            showToast('Nomor invoice disalin', 'success');
                          }}
                          style={{ background: 'none', border: 'none', color: isDark ? '#34d399' : '#047857', cursor: 'pointer', padding: '2px', minWidth: '44px', minHeight: '44px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                        >
                          <Copy size={13} />
                        </button>
                      </div>
                    </div>
                    <div>
                      <span style={{ color: theme.textSecondary, display: 'block', fontSize: '0.68rem' }}>Paket &amp; Siklus</span>
                      <strong style={{ color: isDark ? '#34d399' : '#047857' }}>{d.planLabel} ({d.billingCycle})</strong>
                    </div>
                    <div>
                      <span style={{ color: theme.textSecondary, display: 'block', fontSize: '0.68rem' }}>Jenis Transaksi</span>
                      <strong style={{ color: theme.textPrimary }}>{d.orderTypeLabel}</strong>
                    </div>
                    <div>
                      <span style={{ color: theme.textSecondary, display: 'block', fontSize: '0.68rem' }}>Waktu Pesanan</span>
                      <strong style={{ color: theme.textPrimary }}>{d.createdAt ? new Date(d.createdAt).toLocaleString('id-ID') : '-'}</strong>
                    </div>
                    {d.paidAt && (
                      <div>
                        <span style={{ color: theme.textSecondary, display: 'block', fontSize: '0.68rem' }}>Waktu Lunas</span>
                        <strong style={{ color: isDark ? '#34d399' : '#047857' }}>{new Date(d.paidAt).toLocaleString('id-ID')}</strong>
                      </div>
                    )}
                    <div>
                      <span style={{ color: theme.textSecondary, display: 'block', fontSize: '0.68rem' }}>Diverifikasi Oleh</span>
                      <strong style={{ color: theme.textPrimary }}>{d.approvedByLabel}</strong>
                    </div>
                  </div>
                </div>

                {/* SECTION 2: Informasi Pelanggan & Katalog Merchant */}
                <div style={{
                  padding: '0.85rem',
                  borderRadius: '0.85rem',
                  backgroundColor: theme.cardAlt,
                  border: `1px solid ${theme.border}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.55rem',
                  fontSize: '0.74rem'
                }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: 800, color: theme.textMuted, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    2. Informasi Pelanggan &amp; Toko
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.55rem' }}>
                    <div>
                      <span style={{ color: theme.textSecondary, display: 'block', fontSize: '0.68rem' }}>Nama Toko Katalog</span>
                      <strong style={{ color: theme.textPrimary }}>{d.storeTitle}</strong>
                      {d.storeSlug && <span style={{ display: 'block', fontSize: '0.66rem', color: theme.textMuted }}>/@{d.storeSlug} (Paket Aktif: {d.storeCurrentPlan})</span>}
                    </div>
                    <div>
                      <span style={{ color: theme.textSecondary, display: 'block', fontSize: '0.68rem' }}>Pemilik / Pelanggan</span>
                      <strong style={{ color: theme.textPrimary }}>{d.customerName}</strong>
                      <span style={{ display: 'block', fontSize: '0.66rem', color: theme.textMuted }}>{d.customerEmail}</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', paddingTop: '0.2rem' }}>
                    {cleanWaPhone && (
                      <a
                        href={`https://wa.me/${cleanWaPhone}?text=${encodeURIComponent(`Halo ${d.customerName} (${d.storeTitle}), terkait transaksi langganan #${d.orderNumber} paket ${d.planLabel} senilai Rp ${d.finalAmount.toLocaleString('id-ID')}:`)}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          minHeight: '44px',
                          padding: '0.35rem 0.75rem',
                          borderRadius: '0.55rem',
                          backgroundColor: 'rgba(16, 185, 129, 0.14)',
                          border: '1px solid rgba(16, 185, 129, 0.35)',
                          color: isDark ? '#34d399' : '#047857',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem'
                        }}
                      >
                        <MessageSquare size={13} />
                        <span>Hubungi WA ({displayWaPhone})</span>
                      </a>
                    )}
                    {d.storeSlug && (
                      <a
                        href={`/${d.storeSlug}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          minHeight: '44px',
                          padding: '0.35rem 0.75rem',
                          borderRadius: '0.55rem',
                          backgroundColor: theme.surface,
                          border: `1px solid ${theme.border}`,
                          color: theme.textPrimary,
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem'
                        }}
                      >
                        <Store size={13} />
                        <span>Buka Katalog</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* SECTION 3: Konfigurasi Sistem Pembayaran Spesifik Transaksi */}
                <div style={{
                  padding: '0.85rem',
                  borderRadius: '0.85rem',
                  backgroundColor: `${configAccent}0D`,
                  border: `1.5px solid ${configAccent}40`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.6rem',
                  fontSize: '0.74rem'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.7rem', fontWeight: 800, color: configAccent, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      3. Rincian Sistem Pembayaran ({d.configBadgeLabel})
                    </span>
                  </div>

                  {/* AULAA PAYMENT GATEWAY DETAILS */}
                  {d.isAulaaGateway && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                        <div>
                          <span style={{ color: theme.textSecondary, display: 'block', fontSize: '0.68rem' }}>Provider Gateway</span>
                          <strong style={{ color: theme.textPrimary }}>Aulaa.co ({d.gatewayProvider.toUpperCase()})</strong>
                        </div>
                        <div>
                          <span style={{ color: theme.textSecondary, display: 'block', fontSize: '0.68rem' }}>Sub-Kanal Pembayaran</span>
                          <strong style={{ color: configAccent }}>{d.configChannelLabel}</strong>
                        </div>
                        <div>
                          <span style={{ color: theme.textSecondary, display: 'block', fontSize: '0.68rem' }}>ID Referensi Aulaa</span>
                          <strong style={{ color: theme.textPrimary, fontFamily: 'monospace' }}>{d.gatewayReference || 'Belum diterbitkan'}</strong>
                        </div>
                        <div>
                          <span style={{ color: theme.textSecondary, display: 'block', fontSize: '0.68rem' }}>Status Sesi / Webhook</span>
                          <strong style={{ color: d.isPaid ? (isDark ? '#34d399' : '#047857') : (isDark ? '#fbbf24' : '#92400e') }}>
                            {d.isPaid ? 'Webhook Terverifikasi Lunas' : 'Menunggu Pembayaran / Callback'}
                          </strong>
                        </div>
                      </div>
                      {d.gatewayRawSummary && (
                        <div style={{ padding: '0.5rem 0.65rem', borderRadius: '0.5rem', backgroundColor: theme.surface, border: `1px solid ${theme.border}`, fontSize: '0.68rem', color: theme.textSecondary }}>
                          <strong>Payload Aulaa:</strong> {d.gatewayRawSummary}
                        </div>
                      )}
                      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                        {d.gatewayPaymentLink && (
                          <a
                            href={d.gatewayPaymentLink}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              minHeight: '44px',
                              padding: '0.4rem 0.75rem',
                              borderRadius: '0.55rem',
                              backgroundColor: theme.surface,
                              border: `1px solid ${theme.border}`,
                              color: configAccent,
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              textDecoration: 'none',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem'
                            }}
                          >
                            <ExternalLink size={13} />
                            <span>Buka Link Checkout Aulaa</span>
                          </a>
                        )}
                        <button
                          type="button"
                          disabled={syncingOrderId === selectedProofOrder.id}
                          onClick={() => handleSyncOrderWithAulaa(selectedProofOrder.id)}
                          style={{
                            minHeight: '44px',
                            padding: '0.4rem 0.75rem',
                            borderRadius: '0.55rem',
                            backgroundColor: '#047857',
                            color: '#ffffff',
                            border: 'none',
                            fontSize: '0.7rem',
                            fontWeight: 800,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem'
                          }}
                        >
                          <RefreshCw size={13} className={syncingOrderId === selectedProofOrder.id ? 'animate-spin' : ''} />
                          <span>{syncingOrderId === selectedProofOrder.id ? 'Menyinkronkan...' : 'Cek Status Aulaa'}</span>
                        </button>
                      </div>
                      {d.isGatewayUninitialized && (
                        <UninitializedGatewayOrderNotice
                          orderNumber={d.orderNumber}
                          isDark={isDark}
                          compact
                          isAdminView
                        />
                      )}
                      {adminSyncFeedback && adminSyncFeedback.orderId === selectedProofOrder.id && (
                        <GatewaySyncFeedbackBanner
                          feedback={adminSyncFeedback}
                          onDismiss={() => setAdminSyncFeedback(null)}
                          isDark={isDark}
                        />
                      )}
                    </div>
                  )}

                  {/* MANUAL QRIS MERCHANT DETAILS */}
                  {d.isManualQRIS && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                        <div>
                          <span style={{ color: theme.textSecondary, display: 'block', fontSize: '0.68rem' }}>Merchant QRIS Tujuan</span>
                          <strong style={{ color: theme.textPrimary }}>{d.targetQrisMerchant}</strong>
                        </div>
                        <div>
                          <span style={{ color: theme.textSecondary, display: 'block', fontSize: '0.68rem' }}>Kebijakan Tagihan QRIS</span>
                          <strong style={{ color: configAccent }}>Nominal Pas (Tanpa Kode Unik)</strong>
                        </div>
                        <div>
                          <span style={{ color: theme.textSecondary, display: 'block', fontSize: '0.68rem' }}>Nama Akun / E-Wallet Pengirim</span>
                          <strong style={{ color: theme.textPrimary }}>{d.senderAccountName}</strong>
                        </div>
                        <div>
                          <span style={{ color: theme.textSecondary, display: 'block', fontSize: '0.68rem' }}>Nomor WhatsApp Pengirim</span>
                          <strong style={{ color: theme.textPrimary }}>{displayWaPhone || '-'}</strong>
                        </div>
                      </div>
                      {d.notes && (
                        <div style={{ fontSize: '0.7rem', color: theme.textSecondary }}>
                          Catatan Pengirim: <strong style={{ color: theme.textPrimary }}>{d.notes}</strong>
                        </div>
                      )}
                    </div>
                  )}

                  {/* MANUAL BANK TRANSFER DETAILS */}
                  {d.isManualBank && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                        <div>
                          <span style={{ color: theme.textSecondary, display: 'block', fontSize: '0.68rem' }}>Bank &amp; Rekening Tujuan</span>
                          <strong style={{ color: theme.textPrimary }}>{d.targetBankName} ({d.targetBankAccount})</strong>
                          <span style={{ display: 'block', fontSize: '0.64rem', color: theme.textMuted }}>a.n. {d.targetBankHolder}</span>
                        </div>
                        <div>
                          <span style={{ color: theme.textSecondary, display: 'block', fontSize: '0.68rem' }}>Kode Unik Mutasi 3-Digit</span>
                          <strong style={{ color: configAccent }}>{d.uniqueCode > 0 ? `+Rp ${d.uniqueCode.toLocaleString('id-ID')}` : 'Tanpa Kode Unik'}</strong>
                        </div>
                        <div>
                          <span style={{ color: theme.textSecondary, display: 'block', fontSize: '0.68rem' }}>Nama Rekening Pengirim</span>
                          <strong style={{ color: theme.textPrimary }}>{d.senderAccountName}</strong>
                        </div>
                        <div>
                          <span style={{ color: theme.textSecondary, display: 'block', fontSize: '0.68rem' }}>Nomor WhatsApp Pengirim</span>
                          <strong style={{ color: theme.textPrimary }}>{displayWaPhone || '-'}</strong>
                        </div>
                      </div>
                      {d.notes && (
                        <div style={{ fontSize: '0.7rem', color: theme.textSecondary }}>
                          Catatan Transfer: <strong style={{ color: theme.textPrimary }}>{d.notes}</strong>
                        </div>
                      )}
                    </div>
                  )}

                  {/* COUPON FREE 100% DETAILS */}
                  {d.isFreeCoupon && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                      <div>
                        <span style={{ color: theme.textSecondary, display: 'block', fontSize: '0.68rem' }}>Kode Kupon Digunakan</span>
                        <strong style={{ color: configAccent }}>{d.couponCode || 'FREE100'}</strong>
                      </div>
                      <div>
                        <span style={{ color: theme.textSecondary, display: 'block', fontSize: '0.68rem' }}>Potongan Diskon</span>
                        <strong style={{ color: isDark ? '#34d399' : '#047857' }}>100% (-Rp {d.discountAmount.toLocaleString('id-ID')})</strong>
                      </div>
                    </div>
                  )}

                  {/* Payment Proof Image (Shown for Manual QRIS / Manual Bank or whenever proofUrl exists) */}
                  {(d.isManualQRIS || d.isManualBank || d.proofUrl) && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginTop: '0.25rem' }}>
                      <span style={{ fontSize: '0.68rem', fontWeight: 700, color: theme.textSecondary }}>
                        Lampiran Bukti {d.isManualQRIS ? 'Scan QRIS' : 'Transfer Bank'}:
                      </span>
                      <div style={{ width: '100%', minHeight: '150px', maxHeight: '260px', overflow: 'hidden', borderRadius: '0.75rem', backgroundColor: isDark ? 'rgba(0,0,0,0.3)' : '#e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <AuthenticatedProofImage
                          src={d.proofUrl}
                          alt="Bukti Pembayaran"
                          apiToken={token}
                          fallbackText="Berkas bukti tidak dapat ditampilkan"
                          onClick={(resolvedSrc) => {
                            if (resolvedSrc || d.proofUrl) {
                              openAttachmentLightbox([{ file_url: resolvedSrc || d.proofUrl, file_name: `Bukti_Bayar_${d.orderNumber}.jpg` }]);
                            }
                          }}
                          style={{ maxWidth: '100%', maxHeight: '260px', objectFit: 'contain' }}
                        />
                      </div>
                      {d.proofUrl && (
                        <button
                          type="button"
                          onClick={() => openAttachmentLightbox([{ file_url: d.proofUrl, file_name: `Bukti_Bayar_${d.orderNumber}.jpg` }])}
                          style={{
                            minHeight: '44px',
                            padding: '0.35rem 0.75rem',
                            borderRadius: '0.55rem',
                            backgroundColor: theme.surface,
                            border: `1px solid ${theme.border}`,
                            color: theme.textPrimary,
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.35rem'
                          }}
                        >
                          <Eye size={13} />
                          <span>Perbesar Bukti</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* SECTION 4: Rincian Kalkulasi Tagihan */}
                <div style={{
                  padding: '0.85rem',
                  borderRadius: '0.85rem',
                  backgroundColor: theme.cardAlt,
                  border: `1px solid ${theme.border}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.4rem',
                  fontSize: '0.74rem'
                }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: 800, color: theme.textMuted, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    4. Rincian Kalkulasi Tagihan
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: theme.textSecondary }}>
                    <span>Harga Dasar Paket ({d.planLabel})</span>
                    <strong style={{ color: theme.textPrimary }}>Rp {d.originalAmount.toLocaleString('id-ID')}</strong>
                  </div>
                  {d.discountAmount > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: isDark ? '#34d399' : '#047857' }}>
                      <span>Potongan Kupon {d.couponCode ? `(${d.couponCode})` : ''}</span>
                      <strong>-Rp {d.discountAmount.toLocaleString('id-ID')}</strong>
                    </div>
                  )}
                  {d.isManualBank && d.uniqueCode > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: isDark ? '#38bdf8' : '#0369a1' }}>
                      <span>Kode Unik Mutasi Rekening (3-Digit)</span>
                      <strong>+Rp {d.uniqueCode.toLocaleString('id-ID')}</strong>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.4rem', borderTop: `1px dashed ${theme.border}`, fontSize: '0.84rem' }}>
                    <strong style={{ color: theme.textPrimary }}>Total Tagihan Akhir</strong>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <strong style={{ fontSize: '0.96rem', fontWeight: 900, color: isDark ? '#34d399' : '#047857' }}>
                        Rp {d.finalAmount.toLocaleString('id-ID')}
                      </strong>
                      <button
                        type="button"
                        aria-label="Salin nominal tagihan"
                        onClick={() => {
                          navigator.clipboard.writeText(String(d.finalAmount));
                          showToast('Nominal tagihan disalin', 'success');
                        }}
                        style={{ background: 'none', border: 'none', color: isDark ? '#34d399' : '#047857', cursor: 'pointer', padding: '2px', minWidth: '44px', minHeight: '44px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Copy size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* SECTION 5: Sticky Action Triggers Footer */}
              <div style={{
                padding: '0.75rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px))',
                borderTop: `1px solid ${theme.border}`,
                backgroundColor: theme.surface,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem',
                flexShrink: 0
              }}>
                {canManageFinance && (
                  d.isPending ? (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.25fr', gap: '0.5rem' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectingOrder(selectedProofOrder);
                          setRejectReasonInput(d.isManualQRIS ? 'Dana scan QRIS belum masuk ke mutasi merchant' : d.isAulaaGateway ? 'Pembayaran gateway melewati batas waktu / dibatalkan' : 'Dana transfer belum masuk ke mutasi rekening bank');
                        }}
                        style={{
                          minHeight: '44px',
                          padding: '0.6rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'rgba(239, 68, 68, 0.15)',
                          border: '1px solid rgba(239, 68, 68, 0.35)',
                          color: isDark ? '#fca5a5' : '#b91c1c',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.35rem',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        <XCircle size={15} />
                        <span>Tolak</span>
                      </button>
                      {!d.isGatewayUninitialized && (
                        <button
                          type="button"
                          onClick={() => setPendingOrderConfirm({ order: selectedProofOrder, status: 'active' })}
                          style={{
                            minHeight: '44px',
                            padding: '0.6rem',
                            borderRadius: '0.65rem',
                            backgroundColor: '#047857',
                            color: '#ffffff',
                            border: 'none',
                            fontSize: '0.78rem',
                            fontWeight: 800,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.35rem',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          <CheckCircle2 size={15} />
                          <span>Terima &amp; Aktifkan</span>
                        </button>
                      )}
                    </div>
                  ) : d.isPaid ? (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                      <button
                        type="button"
                        onClick={() => setPendingOrderConfirm({ order: selectedProofOrder, status: 'pending_verification' })}
                        style={{
                          minHeight: '44px',
                          padding: '0.6rem',
                          borderRadius: '0.65rem',
                          backgroundColor: theme.cardAlt,
                          border: `1px solid ${theme.border}`,
                          color: theme.textSecondary,
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.35rem',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        <RotateCcw size={14} />
                        <span>Set Pending</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectingOrder(selectedProofOrder);
                          setRejectReasonInput('Pembatalan verifikasi oleh admin keuangan');
                        }}
                        style={{
                          minHeight: '44px',
                          padding: '0.6rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'rgba(239, 68, 68, 0.14)',
                          border: '1px solid rgba(239, 68, 68, 0.35)',
                          color: isDark ? '#fca5a5' : '#b91c1c',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.35rem',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        <XCircle size={14} />
                        <span>Batalkan</span>
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                      <button
                        type="button"
                        onClick={() => setPendingOrderConfirm({ order: selectedProofOrder, status: 'pending_verification' })}
                        style={{
                          minHeight: '44px',
                          padding: '0.6rem',
                          borderRadius: '0.65rem',
                          backgroundColor: theme.cardAlt,
                          border: `1px solid ${theme.border}`,
                          color: theme.textSecondary,
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.35rem',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        <RotateCcw size={14} />
                        <span>Set Pending</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingOrderConfirm({ order: selectedProofOrder, status: 'active' })}
                        style={{
                          minHeight: '44px',
                          padding: '0.6rem',
                          borderRadius: '0.65rem',
                          backgroundColor: '#047857',
                          color: '#ffffff',
                          border: 'none',
                          fontSize: '0.78rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.35rem',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        <CheckCircle2 size={15} />
                        <span>Aktifkan Ulang</span>
                      </button>
                    </div>
                  )
                )}
                <button
                  type="button"
                  onClick={() => setSelectedProofOrder(null)}
                  style={{
                    minHeight: '44px',
                    padding: '0.65rem',
                    borderRadius: '0.65rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.cardAlt,
                    color: theme.textSecondary,
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    cursor: 'pointer'
                  }}
                >
                  Tutup Rincian
                </button>
              </div>
              </div>
            </div>
          </div>
        );
      })()}

{rejectingOrder && (() => {
        const rejectingStatusRaw = String(rejectingOrder.payment_status || rejectingOrder.status || '').toLowerCase();
        const isRevokingActivePlan = rejectingStatusRaw === 'paid' || rejectingStatusRaw === 'active';
        return (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: theme.modalOverlay,
            backdropFilter: 'blur(8px)',
            zIndex: 100000,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'flex-end'
          }}
          onClick={() => setRejectingOrder(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Tolak atau Batalkan Pesanan #${rejectingOrder.order_number || rejectingOrder.id}`}
            data-mobile-bottom-sheet="true"
            onClick={e => e.stopPropagation()}
            style={{
              position: 'relative',
              maxWidth: '500px',
              width: '100%',
              maxHeight: '90dvh',
              backgroundColor: theme.modalBg,
              borderTopLeftRadius: '1.5rem',
              borderTopRightRadius: '1.5rem',
              border: `1px solid ${theme.borderStrong}`,
              borderBottom: 'none',
              padding: '0.85rem 1.25rem calc(20px + env(safe-area-inset-bottom, 0px))',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
              overflow: 'visible'
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: '-64px',
                height: '64px',
                backgroundColor: theme.modalBg,
                pointerEvents: 'none'
              }}
            />
            <div style={{ display: 'flex', justifyContent: 'center', touchAction: 'none' }}>
              <div style={{ width: '44px', height: '5px', borderRadius: '3px', backgroundColor: isDark ? 'rgba(255,255,255,0.25)' : '#cbd5e1' }} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <div style={{ width: '36px', height: '36px', borderRadius: '0.65rem', backgroundColor: 'rgba(239, 68, 68, 0.15)', color: isDark ? '#fca5a5' : '#b91c1c', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <AlertTriangle size={18} />
              </div>
              <div>
                <h4 style={{ margin: 0, fontSize: '0.94rem', fontWeight: 800, color: theme.textPrimary }}>
                  {isRevokingActivePlan ? 'Cabut Paket Aktif & Batalkan Pesanan' : 'Tolak / Batalkan Pesanan'} #{rejectingOrder.order_number || rejectingOrder.id}
                </h4>
                <span style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                  Pilih atau tulis alasan penolakan untuk diinformasikan ke merchant
                </span>
              </div>
            </div>

            {isRevokingActivePlan && (
              <div
                role="alert"
                style={{
                  padding: '0.75rem 0.9rem',
                  borderRadius: '0.75rem',
                  backgroundColor: 'rgba(225, 29, 72, 0.12)',
                  border: '1px solid rgba(225, 29, 72, 0.4)',
                  color: isDark ? '#fecdd3' : '#9f1239',
                  fontSize: '0.74rem',
                  lineHeight: 1.5,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.25rem'
                }}
              >
                <strong style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: isDark ? '#fda4af' : '#be123c' }}>
                  <ShieldAlert size={14} />
                  <span>Peringatan Dampak: Cabut Paket Aktif</span>
                </strong>
                <span>
                  Transaksi ini berstatus <strong>LUNAS &amp; AKTIF</strong>. Menolak atau membatalkan transaksi ini akan langsung mencabut paket Pro aktif pada katalog terkait, mengembalikan kuota ke Free, dan mengirim notifikasi pembatalan ke merchant.
                </span>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {[
                'Dana belum masuk ke mutasi rekening / QRIS platform',
                'Nominal pembayaran tidak sesuai tagihan invoice',
                'Foto bukti pembayaran buram, terpotong, atau tidak valid',
                'Batas waktu pembayaran telah kedaluwarsa'
              ].map(preset => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRejectReasonInput(preset)}
                  style={{
                    minHeight: '44px',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '0.6rem',
                    backgroundColor: rejectReasonInput === preset ? 'rgba(239, 68, 68, 0.12)' : theme.cardAlt,
                    border: `1px solid ${rejectReasonInput === preset ? (isDark ? '#fca5a5' : '#b91c1c') : theme.border}`,
                    color: rejectReasonInput === preset ? (isDark ? '#fca5a5' : '#b91c1c') : theme.textSecondary,
                    fontSize: '0.73rem',
                    fontWeight: 600,
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  {preset}
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              value={rejectReasonInput}
              onChange={e => setRejectReasonInput(e.target.value)}
              placeholder="Tulis alasan penolakan..."
              style={{
                width: '100%',
                padding: '0.65rem 0.85rem',
                borderRadius: '0.65rem',
                backgroundColor: theme.surface,
                border: `1px solid ${theme.border}`,
                color: theme.textPrimary,
                fontSize: '0.78rem',
                boxSizing: 'border-box',
                resize: 'vertical'
              }}
            />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: '0.5rem' }}>
              <button
                type="button"
                onClick={() => setRejectingOrder(null)}
                style={{
                  minHeight: '44px',
                  padding: '0.6rem',
                  borderRadius: '0.65rem',
                  backgroundColor: theme.cardAlt,
                  border: `1px solid ${theme.border}`,
                  color: theme.textSecondary,
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleUpdateOrderStatus(rejectingOrder.id, 'rejected', rejectReasonInput)}
                style={{
                  minHeight: '44px',
                  padding: '0.6rem',
                  borderRadius: '0.65rem',
                  backgroundColor: '#dc2626',
                  border: 'none',
                  color: '#ffffff',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                {isRevokingActivePlan ? 'Ya, Cabut Paket & Tolak' : 'Konfirmasi Tolak'}
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {pendingOrderConfirm && (() => {
        const ord = pendingOrderConfirm.order;
        const d = describeSubscriptionOrder(ord);
        const isApprove = pendingOrderConfirm.status === 'active';
        return (
          <ImpactConfirmDialog
            open={true}
            device="mobile"
            isDark={isDark}
            tone={isApprove ? 'success' : 'warning'}
            title={
              isApprove
                ? 'Terima Pembayaran & Aktifkan Paket?'
                : 'Kembalikan Pesanan ke Status Pending?'
            }
            subtitle={`Invoice #${d.orderNumber} • ${d.storeTitle}`}
            details={[
              { label: 'Katalog', value: d.storeSlug ? `${d.storeTitle} (@${d.storeSlug})` : d.storeTitle },
              { label: 'Paket & Siklus', value: `${d.planLabel} (${d.billingCycle})` },
              { label: 'Total Tagihan', value: `Rp ${d.finalAmount.toLocaleString('id-ID')}`, tone: isApprove ? 'success' : 'neutral' },
              { label: 'Status Saat Ini', value: d.statusLabel, tone: d.isPaid ? 'warning' : 'neutral' },
            ]}
            impactList={
              isApprove
                ? [
                    'Status pesanan langsung berubah menjadi LUNAS & AKTIF.',
                    `Paket ${d.planLabel} dan lencana Terverifikasi Pro langsung aktif pada katalog merchant.`,
                    'Notifikasi aktivasi & email invoice lunas dikirim otomatis ke merchant.',
                  ]
                : [
                    'Status pesanan dikembalikan ke antrean Menunggu Verifikasi (Pending).',
                    ...(d.isPaid
                      ? ['Perhatian: transaksi ini sebelumnya berstatus Lunas & Aktif — pastikan status paket katalog ikut ditinjau ulang.']
                      : []),
                    'Perubahan status dicatat ke Audit Trail keuangan platform.',
                  ]
            }
            confirmLabel={isApprove ? 'Ya, Terima & Aktifkan' : 'Ya, Set Pending'}
            busy={orderConfirmBusy}
            onConfirm={async () => {
              if (orderConfirmBusy) return;
              setOrderConfirmBusy(true);
              try {
                await handleUpdateOrderStatus(ord.id, pendingOrderConfirm.status);
                setPendingOrderConfirm(null);
              } finally {
                setOrderConfirmBusy(false);
              }
            }}
            onCancel={() => {
              if (!orderConfirmBusy) setPendingOrderConfirm(null);
            }}
          />
        );
      })()}

{activeFilterModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 12000,
            backgroundColor: isDark ? 'rgba(0, 0, 0, 0.75)' : 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            animation: 'fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
          onClick={() => setActiveFilterModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeFilterModal === 'category' ? 'Pilih Kategori Tiket' : 'Pilih Tingkat Prioritas'}
            data-mobile-bottom-sheet="true"
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              transform: `translateY(${filterSheetDragY}px)`,
              transition: isFilterSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              maxHeight: '90dvh',
              display: 'flex',
              flexDirection: 'column',
              padding: 0,
              backgroundColor: theme.surface,
              borderTop: `1px solid ${theme.borderStrong}`,
              borderTopLeftRadius: '1.5rem',
              borderTopRightRadius: '1.5rem',
              boxShadow: isDark ? '0 -12px 48px rgba(0, 0, 0, 0.6)' : '0 -10px 35px rgba(0, 0, 0, 0.12)',
              color: theme.textPrimary,
              boxSizing: 'border-box',
              width: '100%',
              overflow: 'visible'
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: '-64px',
                height: '64px',
                backgroundColor: theme.surface,
                pointerEvents: 'none'
              }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, maxHeight: '90dvh', paddingTop: '0.65rem', overflow: 'hidden', borderTopLeftRadius: '1.5rem', borderTopRightRadius: '1.5rem' }}>
            {/* Smooth Drag Handle Area (Clean Touch & Mouse Dismiss) */}
            <div
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'center',
                padding: '0.35rem 0 0.75rem',
                flexShrink: 0,
                cursor: isFilterSheetDragging ? 'grabbing' : 'grab',
                touchAction: 'none',
                userSelect: 'none'
              }}
              onTouchStart={(e) => handleFilterSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleFilterSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={handleFilterSheetDragEnd}
              onMouseDown={(e) => handleFilterSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleFilterSheetDragMove(e.clientY)}
              onMouseUp={handleFilterSheetDragEnd}
            >
              <div style={{
                width: '44px',
                height: '5px',
                borderRadius: '999px',
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.25)' : 'rgba(0, 0, 0, 0.18)'
              }} />
            </div>

            {/* Header (Clean without X icon, dismissible via drag handle, backdrop, or footer actions) */}
            <div
              style={{
                padding: '0.15rem 1.25rem 0.75rem',
                borderBottom: `1px solid ${theme.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                width: '100%',
                boxSizing: 'border-box',
                flexShrink: 0,
                touchAction: 'none'
              }}
              onTouchStart={(e) => handleFilterSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleFilterSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={handleFilterSheetDragEnd}
              onMouseDown={(e) => handleFilterSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleFilterSheetDragMove(e.clientY)}
              onMouseUp={handleFilterSheetDragEnd}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flex: 1, minWidth: 0 }}>
                {activeFilterModal === 'category' ? (
                  <Tag size={18} style={{ color: isDark ? '#34d399' : '#047857', flexShrink: 0 }} />
                ) : (
                  <AlertCircle size={18} style={{ color: isDark ? '#34d399' : '#047857', flexShrink: 0 }} />
                )}
                <h3 style={{
                  fontSize: '0.98rem',
                  fontWeight: 800,
                  color: theme.textPrimary,
                  margin: 0,
                  letterSpacing: '-0.01em',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}>
                  {activeFilterModal === 'category' ? 'Pilih Kategori Tiket' : 'Pilih Tingkat Prioritas'}
                </h3>
              </div>
            </div>

            {/* Search Bar for Category if availableCategories > 4 */}
            {activeFilterModal === 'category' && availableCategories.length > 4 && (
              <div style={{ padding: '0.65rem 1.25rem 0.25rem', flexShrink: 0 }}>
                <div style={{ position: 'relative', width: '100%' }}>
                  <Search size={14} style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)', color: isDark ? '#94a3b8' : '#475569', pointerEvents: 'none' }} />
                  <input
                    type="text"
                    className={`filter-search-input ${isDark ? 'dark-input' : 'light-input'}`}
                    placeholder="Cari kategori tiket..."
                    value={filterSearchQuery}
                    onChange={(e) => setFilterSearchQuery(e.target.value)}
                    style={{
                      width: '100%',
                      minHeight: '44px',
                      padding: '0.6rem 2.75rem 0.6rem 2.25rem',
                      borderRadius: '0.75rem',
                      border: `1.5px solid ${isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)'}`,
                      backgroundColor: isDark ? 'rgba(0, 0, 0, 0.35)' : '#ffffff',
                      color: theme.textPrimary,
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      outline: 'none',
                      boxSizing: 'border-box',
                      boxShadow: isDark ? 'inset 0 1px 3px rgba(0,0,0,0.5)' : 'inset 0 1px 2px rgba(0,0,0,0.04)'
                    }}
                  />
                  {filterSearchQuery && (
                    <button
                      type="button"
                      aria-label="Hapus pencarian kategori"
                      onClick={() => setFilterSearchQuery('')}
                      style={{ position: 'absolute', right: '0.15rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: isDark ? '#94a3b8' : '#475569', cursor: 'pointer', minWidth: '44px', minHeight: '44px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Scrollable Body */}
            <div style={{
              overflowY: 'auto',
              overscrollBehavior: 'contain',
              maxHeight: '52vh',
              padding: '0.65rem 1.25rem 0.85rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.45rem',
              flex: 1,
              minHeight: 0
            }}>
              {activeFilterModal === 'category' ? (
                <>
                  {/* Option: Semua Kategori */}
                  <button
                    type="button"
                    onClick={() => {
                      setTicketCategoryFilter('all');
                      setActiveFilterModal(null);
                    }}
                    style={{
                      width: '100%',
                      minHeight: '44px',
                      padding: '0.8rem 0.95rem',
                      borderRadius: '0.75rem',
                      backgroundColor: ticketCategoryFilter === 'all'
                        ? (isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.1)')
                        : theme.cardAlt,
                      border: ticketCategoryFilter === 'all'
                        ? `1.5px solid ${isDark ? '#34d399' : '#047857'}`
                        : `1px solid ${theme.border}`,
                      color: ticketCategoryFilter === 'all' ? (isDark ? '#34d399' : '#047857') : theme.textPrimary,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      cursor: 'pointer',
                      textAlign: 'left',
                      fontFamily: 'inherit',
                      boxSizing: 'border-box',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flex: 1, minWidth: 0 }}>
                      <span style={{ fontSize: '0.86rem', fontWeight: ticketCategoryFilter === 'all' ? 800 : 600, color: ticketCategoryFilter === 'all' ? (isDark ? '#34d399' : '#047857') : theme.textPrimary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        Semua Kategori
                      </span>
                      <span style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '0.12rem 0.45rem',
                        borderRadius: '999px',
                        backgroundColor: ticketCategoryFilter === 'all' ? (isDark ? 'rgba(0,0,0,0.3)' : 'rgba(16, 185, 129, 0.15)') : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'),
                        color: ticketCategoryFilter === 'all' ? (isDark ? '#34d399' : '#047857') : theme.textSecondary,
                        flexShrink: 0
                      }}>
                        {tickets.length} tiket
                      </span>
                    </div>
                    <div style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '50%',
                      border: ticketCategoryFilter === 'all' ? '1.5px solid #047857' : `1.5px solid ${theme.borderStrong}`,
                      backgroundColor: ticketCategoryFilter === 'all' ? '#047857' : 'transparent',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      boxShadow: ticketCategoryFilter === 'all' ? '0 0 10px var(--primary-glow, rgba(16, 185, 129, 0.35))' : 'none'
                    }}>
                      {ticketCategoryFilter === 'all' && (
                        <Check size={12} strokeWidth={3.5} color="#ffffff" />
                      )}
                    </div>
                  </button>

                  {/* Category Items */}
                  {availableCategories
                    .filter((cat: any) => !filterSearchQuery.trim() || cat.label.toLowerCase().includes(filterSearchQuery.toLowerCase()))
                    .map((cat: any) => {
                      const isSelected = ticketCategoryFilter === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            setTicketCategoryFilter(cat.id);
                            setActiveFilterModal(null);
                          }}
                          style={{
                            width: '100%',
                            minHeight: '44px',
                            padding: '0.8rem 0.95rem',
                            borderRadius: '0.75rem',
                            backgroundColor: isSelected
                              ? (isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.1)')
                              : theme.cardAlt,
                            border: isSelected
                              ? `1.5px solid ${isDark ? '#34d399' : '#047857'}`
                              : `1px solid ${theme.border}`,
                            color: isSelected ? (isDark ? '#34d399' : '#047857') : theme.textPrimary,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.75rem',
                            cursor: 'pointer',
                            textAlign: 'left',
                            fontFamily: 'inherit',
                            boxSizing: 'border-box',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flex: 1, minWidth: 0 }}>
                            <span style={{ fontSize: '0.86rem', fontWeight: isSelected ? 800 : 600, color: isSelected ? (isDark ? '#34d399' : '#047857') : theme.textPrimary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {cat.label}
                            </span>
                            <span style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              padding: '0.12rem 0.45rem',
                              borderRadius: '999px',
                              backgroundColor: isSelected ? (isDark ? 'rgba(0,0,0,0.3)' : 'rgba(16, 185, 129, 0.15)') : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'),
                              color: isSelected ? (isDark ? '#34d399' : '#047857') : theme.textSecondary,
                              flexShrink: 0
                            }}>
                              {cat.count} tiket
                            </span>
                          </div>
                          <div style={{
                            width: '22px',
                            height: '22px',
                            borderRadius: '50%',
                            border: isSelected ? '1.5px solid #047857' : `1.5px solid ${theme.borderStrong}`,
                            backgroundColor: isSelected ? '#047857' : 'transparent',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            boxShadow: isSelected ? '0 0 10px var(--primary-glow, rgba(16, 185, 129, 0.35))' : 'none'
                          }}>
                            {isSelected && (
                              <Check size={12} strokeWidth={3.5} color="#ffffff" />
                            )}
                          </div>
                        </button>
                      );
                    })}
                </>
              ) : (
                <>
                  {/* Option: Semua Prioritas */}
                  <button
                    type="button"
                    onClick={() => {
                      setTicketPriorityFilter('all');
                      setActiveFilterModal(null);
                    }}
                    style={{
                      width: '100%',
                      minHeight: '44px',
                      padding: '0.8rem 0.95rem',
                      borderRadius: '0.75rem',
                      backgroundColor: ticketPriorityFilter === 'all'
                        ? (isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.1)')
                        : theme.cardAlt,
                      border: ticketPriorityFilter === 'all'
                        ? `1.5px solid ${isDark ? '#34d399' : '#047857'}`
                        : `1px solid ${theme.border}`,
                      color: ticketPriorityFilter === 'all' ? (isDark ? '#34d399' : '#047857') : theme.textPrimary,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      cursor: 'pointer',
                      textAlign: 'left',
                      fontFamily: 'inherit',
                      boxSizing: 'border-box',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flex: 1, minWidth: 0 }}>
                      <span style={{ fontSize: '0.86rem', fontWeight: ticketPriorityFilter === 'all' ? 800 : 600, color: ticketPriorityFilter === 'all' ? (isDark ? '#34d399' : '#047857') : theme.textPrimary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        Semua Tingkat Prioritas
                      </span>
                      <span style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '0.12rem 0.45rem',
                        borderRadius: '999px',
                        backgroundColor: ticketPriorityFilter === 'all' ? (isDark ? 'rgba(0,0,0,0.3)' : 'rgba(16, 185, 129, 0.15)') : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'),
                        color: ticketPriorityFilter === 'all' ? (isDark ? '#34d399' : '#047857') : theme.textSecondary,
                        flexShrink: 0
                      }}>
                        {tickets.length} tiket
                      </span>
                    </div>
                    <div style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '50%',
                      border: ticketPriorityFilter === 'all' ? '1.5px solid #047857' : `1.5px solid ${theme.borderStrong}`,
                      backgroundColor: ticketPriorityFilter === 'all' ? '#047857' : 'transparent',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      boxShadow: ticketPriorityFilter === 'all' ? '0 0 10px var(--primary-glow, rgba(16, 185, 129, 0.35))' : 'none'
                    }}>
                      {ticketPriorityFilter === 'all' && (
                        <Check size={12} strokeWidth={3.5} color="#ffffff" />
                      )}
                    </div>
                  </button>

                  {/* Priority Items */}
                  {availablePriorities.map((prio: any) => {
                    const isSelected = ticketPriorityFilter === prio.id;
                    return (
                      <button
                        key={prio.id}
                        type="button"
                        onClick={() => {
                          setTicketPriorityFilter(prio.id);
                          setActiveFilterModal(null);
                        }}
                        style={{
                          width: '100%',
                          minHeight: '44px',
                          padding: '0.8rem 0.95rem',
                          borderRadius: '0.75rem',
                          backgroundColor: isSelected
                            ? (isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.1)')
                            : theme.cardAlt,
                          border: isSelected
                            ? `1.5px solid ${isDark ? '#34d399' : '#047857'}`
                            : `1px solid ${theme.border}`,
                          color: isSelected ? (isDark ? '#34d399' : '#047857') : theme.textPrimary,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.75rem',
                          cursor: 'pointer',
                          textAlign: 'left',
                          fontFamily: 'inherit',
                          boxSizing: 'border-box',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flex: 1, minWidth: 0 }}>
                          <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: prio.color, flexShrink: 0 }} />
                          <span style={{ fontSize: '0.86rem', fontWeight: isSelected ? 800 : 600, color: isSelected ? (isDark ? '#34d399' : '#047857') : theme.textPrimary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {prio.label}
                          </span>
                          <span style={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            padding: '0.12rem 0.45rem',
                            borderRadius: '999px',
                            backgroundColor: isSelected ? (isDark ? 'rgba(0,0,0,0.3)' : 'rgba(16, 185, 129, 0.15)') : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'),
                            color: isSelected ? (isDark ? '#34d399' : '#047857') : theme.textSecondary,
                            flexShrink: 0
                          }}>
                            {prio.count} tiket
                          </span>
                        </div>
                        <div style={{
                          width: '22px',
                          height: '22px',
                          borderRadius: '50%',
                          border: isSelected ? '1.5px solid #047857' : `1.5px solid ${theme.borderStrong}`,
                          backgroundColor: isSelected ? '#047857' : 'transparent',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          boxShadow: isSelected ? '0 0 10px var(--primary-glow, rgba(16, 185, 129, 0.35))' : 'none'
                        }}>
                          {isSelected && (
                            <Check size={12} strokeWidth={3.5} color="#ffffff" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </>
              )}
            </div>

            {/* Sticky Footer */}
            <div style={{
              padding: '0.75rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px))',
              borderTop: `1px solid ${theme.border}`,
              backgroundColor: theme.surface,
              display: 'flex',
              gap: '0.65rem',
              width: '100%',
              boxSizing: 'border-box',
              flexShrink: 0,
              marginTop: 'auto'
            }}>
              <button
                type="button"
                onClick={() => {
                  if (activeFilterModal === 'category') {
                    setTicketCategoryFilter('all');
                  } else {
                    setTicketPriorityFilter('all');
                  }
                  setActiveFilterModal(null);
                }}
                style={{
                  flex: 1,
                  minHeight: '44px',
                  padding: '0.75rem',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  borderRadius: '0.75rem',
                  backgroundColor: theme.cardAlt,
                  border: `1px solid ${theme.border}`,
                  color: theme.textPrimary,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setActiveFilterModal(null)}
                style={{
                  flex: 2,
                  minHeight: '44px',
                  padding: '0.75rem',
                  fontSize: '0.84rem',
                  fontWeight: 800,
                  borderRadius: '0.75rem',
                  backgroundColor: '#047857',
                  color: '#ffffff',
                  border: 'none',
                  cursor: 'pointer',
                  boxShadow: '0 4px 14px var(--primary-glow, rgba(16, 185, 129, 0.35))',
                  transition: 'all 0.15s ease'
                }}
              >
                Tutup
              </button>
            </div>
            </div>
          </div>
        </div>
      )}

{showFooterStatusMenu && selectedTicket && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 13500,
            backgroundColor: isDark ? 'rgba(0, 0, 0, 0.75)' : 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            animation: 'fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
          onClick={() => {
            setShowFooterStatusMenu(false);
            setStatusSheetDragY(0);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Status Pengerjaan Tiket"
            data-mobile-bottom-sheet="true"
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              transform: `translateY(${statusSheetDragY}px)`,
              transition: isStatusSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              maxHeight: '90dvh',
              display: 'flex',
              flexDirection: 'column',
              padding: 0,
              backgroundColor: theme.surface,
              borderTop: `1px solid ${theme.borderStrong}`,
              borderTopLeftRadius: '1.5rem',
              borderTopRightRadius: '1.5rem',
              boxShadow: isDark ? '0 -12px 48px rgba(0, 0, 0, 0.6)' : '0 -10px 35px rgba(0, 0, 0, 0.12)',
              color: theme.textPrimary,
              boxSizing: 'border-box',
              width: '100%',
              overflow: 'visible'
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: '-64px',
                height: '64px',
                backgroundColor: theme.surface,
                pointerEvents: 'none'
              }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, maxHeight: '90dvh', paddingTop: '0.65rem', overflow: 'hidden', borderTopLeftRadius: '1.5rem', borderTopRightRadius: '1.5rem' }}>
            {/* Smooth Drag Handle Area (Touch & Mouse Drag to Dismiss) */}
            <div
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'center',
                padding: '0.35rem 0 0.75rem',
                flexShrink: 0,
                cursor: isStatusSheetDragging ? 'grabbing' : 'grab',
                touchAction: 'none',
                userSelect: 'none'
              }}
              onTouchStart={(e) => handleStatusSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleStatusSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={handleStatusSheetDragEnd}
              onMouseDown={(e) => handleStatusSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleStatusSheetDragMove(e.clientY)}
              onMouseUp={handleStatusSheetDragEnd}
            >
              <div style={{
                width: '44px',
                height: '5px',
                borderRadius: '999px',
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.25)' : 'rgba(0, 0, 0, 0.18)'
              }} />
            </div>

            {/* Header (Clean, draggable, WITHOUT X icon, matching platform standard) */}
            <div
              style={{
                padding: '0.15rem 1.25rem 0.85rem',
                borderBottom: `1px solid ${theme.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexShrink: 0,
                cursor: isStatusSheetDragging ? 'grabbing' : 'grab',
                touchAction: 'none',
                userSelect: 'none'
              }}
              onTouchStart={(e) => handleStatusSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleStatusSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={handleStatusSheetDragEnd}
              onMouseDown={(e) => handleStatusSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleStatusSheetDragMove(e.clientY)}
              onMouseUp={handleStatusSheetDragEnd}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <Activity size={18} style={{ color: isDark ? '#38bdf8' : '#0369a1' }} />
                  <h3 style={{
                    fontSize: '1.02rem',
                    fontWeight: 800,
                    color: theme.textPrimary,
                    letterSpacing: '-0.02em',
                    margin: 0
                  }}>
                    Status Pengerjaan Tiket
                  </h3>
                </div>
                <span style={{ fontSize: '0.73rem', color: theme.textSecondary }}>
                  Pilih status terbaru untuk tiket #{selectedTicket.ticket_number || selectedTicket.id}
                </span>
              </div>
            </div>

            {/* Scrollable Body: Standard Selection List */}
            <div style={{ padding: '1rem 1.15rem calc(1.5rem + env(safe-area-inset-bottom, 0px))', display: 'flex', flexDirection: 'column', gap: '0.65rem', overflowY: 'auto', overscrollBehavior: 'contain', WebkitOverflowScrolling: 'touch' }}>
              {[
                { id: 'open', label: 'Open (Baru)', desc: 'Tiket baru masuk dari merchant, menunggu respons pertama tim CS.', color: '#06b6d4' },
                { id: 'waiting_agent', label: 'Butuh Respon CS', desc: 'Merchant telah membalas, menunggu tanggapan staf CS.', color: isDark ? '#38bdf8' : '#0369a1' },
                { id: 'in_progress', label: 'Proses (In Progress)', desc: 'Sedang dalam penanganan / investigasi aktif oleh staf CS.', color: isDark ? '#fbbf24' : '#92400e' },
                { id: 'waiting_user', label: 'Tunggu User (Pending)', desc: 'CS telah membalas, menunggu tanggapan merchant (Otomatis saat membalas).', color: isDark ? '#d8b4fe' : '#7e22ce' },
                { id: 'resolved', label: 'Selesai (Resolved)', desc: 'Kendala tuntas diselesaikan. Tiket masuk masa sanggah 7 hari sebelum ditutup.', color: isDark ? '#34d399' : '#047857' },
                { id: 'closed', label: 'Tutup (Closed)', desc: 'Tiket ditutup permanen dan diarsipkan secara Read-Only.', color: '#64748b' }
              ].map(st => {
                const isSelected = selectedTicket.status === st.id;
                const isResolvedLocked = st.id === 'resolved' && selectedTicket.status === 'resolved';
                return (
                  <button
                    key={st.id}
                    type="button"
                    disabled={isResolvedLocked}
                    onClick={async () => {
                      if (isResolvedLocked) return;
                      setShowFooterStatusMenu(false);
                      setStatusSheetDragY(0);
                      await handleUpdateTicketStatus(selectedTicket.id, st.id);
                    }}
                    style={{
                      width: '100%',
                      minHeight: '44px',
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.85rem 1rem',
                      borderRadius: '0.95rem',
                      backgroundColor: isSelected
                        ? (isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(3, 105, 161, 0.07)')
                        : (isDark ? 'rgba(255, 255, 255, 0.03)' : '#f8fafc'),
                      border: isSelected
                        ? `1.5px solid ${isDark ? '#38bdf8' : '#0369a1'}`
                        : `1px solid ${theme.border}`,
                      cursor: isResolvedLocked ? 'not-allowed' : 'pointer',
                      opacity: isResolvedLocked ? 0.6 : 1,
                      transition: 'all 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
                      gap: '0.75rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1 }}>
                      <span style={{
                        width: '12px',
                        height: '12px',
                        borderRadius: '50%',
                        backgroundColor: st.color,
                        flexShrink: 0,
                        boxShadow: `0 0 10px ${st.color}55`
                      }} />
                      <div style={{ flex: 1 }}>
                        <div style={{
                          fontSize: '0.86rem',
                          fontWeight: isSelected ? 800 : 700,
                          color: isSelected ? (isDark ? '#38bdf8' : '#0369a1') : theme.textPrimary,
                          marginBottom: '0.15rem'
                        }}>
                          {st.label}
                        </div>
                        <div style={{ fontSize: '0.71rem', color: theme.textSecondary, lineHeight: 1.4 }}>
                          {st.desc}
                        </div>
                      </div>
                    </div>

                    {/* Radio / Check Indicator */}
                    <div style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '50%',
                      border: isSelected ? '2px solid #0369a1' : `2px solid ${theme.borderStrong}`,
                      backgroundColor: isSelected ? '#0369a1' : 'transparent',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      {isSelected && <Check size={14} color="#ffffff" strokeWidth={3} />}
                    </div>
                  </button>
                );
              })}
            </div>
            </div>
          </div>
        </div>
      )}

{showTemplateModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 13000,
            backgroundColor: isDark ? 'rgba(0, 0, 0, 0.75)' : 'rgba(15, 23, 42, 0.5)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            animation: 'fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
          onClick={() => {
            setShowTemplateModal(false);
            setTemplateSheetDragY(0);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Template Balasan Cepat"
            data-mobile-bottom-sheet="true"
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              transform: `translateY(${templateSheetDragY}px)`,
              transition: isTemplateSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              maxHeight: '90dvh',
              display: 'flex',
              flexDirection: 'column',
              padding: 0,
              backgroundColor: theme.surface,
              borderTop: `1px solid ${theme.borderStrong}`,
              borderTopLeftRadius: '1.5rem',
              borderTopRightRadius: '1.5rem',
              boxShadow: isDark ? '0 -12px 48px rgba(0, 0, 0, 0.6)' : '0 -10px 35px rgba(0, 0, 0, 0.12)',
              color: theme.textPrimary,
              boxSizing: 'border-box',
              width: '100%',
              overflow: 'visible'
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: '-64px',
                height: '64px',
                backgroundColor: theme.surface,
                pointerEvents: 'none'
              }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, maxHeight: '90dvh', paddingTop: '0.65rem', overflow: 'hidden', borderTopLeftRadius: '1.5rem', borderTopRightRadius: '1.5rem' }}>
            {/* Smooth Drag Handle Area (Touch & Mouse Drag to Dismiss) */}
            <div
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'center',
                padding: '0.35rem 0 0.75rem',
                flexShrink: 0,
                cursor: isTemplateSheetDragging ? 'grabbing' : 'grab',
                touchAction: 'none',
                userSelect: 'none'
              }}
              onTouchStart={(e) => handleTemplateSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleTemplateSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={handleTemplateSheetDragEnd}
              onMouseDown={(e) => handleTemplateSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleTemplateSheetDragMove(e.clientY)}
              onMouseUp={handleTemplateSheetDragEnd}
            >
              <div style={{
                width: '44px',
                height: '5px',
                borderRadius: '999px',
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.25)' : 'rgba(0, 0, 0, 0.18)'
              }} />
            </div>

            {/* Header (Clean, draggable, without X icon, sleek & elegant styling) */}
            <div
              style={{
                padding: '0.15rem 1.25rem 0.85rem',
                borderBottom: `1px solid ${theme.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexShrink: 0,
                cursor: isTemplateSheetDragging ? 'grabbing' : 'grab',
                touchAction: 'none',
                userSelect: 'none'
              }}
              onTouchStart={(e) => handleTemplateSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleTemplateSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={handleTemplateSheetDragEnd}
              onMouseDown={(e) => handleTemplateSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleTemplateSheetDragMove(e.clientY)}
              onMouseUp={handleTemplateSheetDragEnd}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                <h3 style={{
                  fontSize: '1rem',
                  fontWeight: 800,
                  color: theme.textPrimary,
                  letterSpacing: '-0.02em',
                  margin: 0
                }}>
                  Template Balasan Cepat
                </h3>
                <span style={{ fontSize: '0.72rem', color: theme.textMuted }}>
                  Pilih template untuk mengisi balasan otomatis
                </span>
              </div>

              {/* Kelola Master Button (Premium Pill, NO crude emoji, NO X icon) */}
              <button
                type="button"
                onClick={handleNavigateToTemplatesMaster}
                style={{
                  minHeight: '44px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.42rem 0.85rem',
                  borderRadius: '999px',
                  backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(3, 105, 161, 0.08)',
                  color: isDark ? '#38bdf8' : '#0369a1',
                  border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.28)' : 'rgba(3, 105, 161, 0.22)'}`,
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                  transition: 'all 0.15s ease',
                  flexShrink: 0
                }}
                title="Buka Pengaturan Master Template"
              >
                <SlidersHorizontal size={13} strokeWidth={2.2} />
                <span>Kelola Master</span>
              </button>
            </div>

            {/* Search Bar */}
            <div style={{ padding: '0.75rem 1.25rem 0.35rem', flexShrink: 0 }}>
              <div style={{ position: 'relative', width: '100%' }}>
                <Search size={14} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: isDark ? '#94a3b8' : '#475569', pointerEvents: 'none' }} />
                <input
                  type="text"
                  className={`filter-search-input ${isDark ? 'dark-input' : 'light-input'}`}
                  placeholder="Cari judul, shortcut (/salam), atau isi..."
                  value={templateSearchQuery}
                  onChange={(e) => setTemplateSearchQuery(e.target.value)}
                  style={{
                    width: '100%',
                    minHeight: '44px',
                    padding: '0.55rem 2.75rem 0.55rem 2.3rem',
                    borderRadius: '0.75rem',
                    backgroundColor: isDark ? '#0f172a' : '#ffffff',
                    border: `1px solid ${theme.border}`,
                    color: theme.textPrimary,
                    fontSize: '0.82rem',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
                {templateSearchQuery && (
                  <button
                    type="button"
                    aria-label="Hapus pencarian template"
                    onClick={() => setTemplateSearchQuery('')}
                    style={{ position: 'absolute', right: '0.15rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: isDark ? '#94a3b8' : '#475569', cursor: 'pointer', minWidth: '44px', minHeight: '44px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {/* Category Filter Pills */}
            <div style={{ display: 'flex', gap: '0.35rem', overflowX: 'auto', padding: '0.4rem 1.25rem', flexShrink: 0 }}>
              {[
                { id: 'all', label: 'Semua' },
                { id: 'general', label: 'Umum' },
                { id: 'billing', label: 'Keuangan' },
                { id: 'technical', label: 'Teknis' },
                { id: 'closing', label: 'Penutupan' },
                { id: 'account', label: 'Akun' }
              ].map(cat => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setTemplateCategoryFilter(cat.id)}
                  style={{
                    minHeight: '44px',
                    padding: '0.45rem 0.85rem',
                    borderRadius: '999px',
                    fontSize: '0.72rem',
                    fontWeight: templateCategoryFilter === cat.id ? 800 : 600,
                    backgroundColor: templateCategoryFilter === cat.id
                      ? '#0369a1'
                      : (isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)'),
                    color: templateCategoryFilter === cat.id ? '#ffffff' : theme.textSecondary,
                    border: 'none',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                  }}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Templates List */}
            <div style={{
              flex: 1,
              overflowY: 'auto',
              overscrollBehavior: 'contain',
              WebkitOverflowScrolling: 'touch',
              padding: '0.5rem 1.25rem calc(1.5rem + env(safe-area-inset-bottom, 0px))',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
              boxSizing: 'border-box'
            }}>
              {loadingTemplates ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.8rem' }}>
                  <RefreshCw size={18} className="animate-spin" style={{ margin: '0 auto 0.4rem', display: 'block', color: isDark ? '#38bdf8' : '#0369a1' }} />
                  Memuat template balasan...
                </div>
              ) : cannedTemplates.filter((t: any) => {
                if (t.is_active === false) return false;
                if (templateCategoryFilter !== 'all' && t.category !== templateCategoryFilter) return false;
                if (templateSearchQuery.trim()) {
                  const q = templateSearchQuery.toLowerCase();
                  return t.title?.toLowerCase().includes(q) || t.shortcut?.toLowerCase().includes(q) || t.content?.toLowerCase().includes(q);
                }
                return true;
              }).length === 0 ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: theme.textMuted, fontSize: '0.8rem' }}>
                  Tidak ada template yang cocok.
                </div>
              ) : (
                cannedTemplates
                  .filter((t: any) => {
                    if (t.is_active === false) return false;
                    if (templateCategoryFilter !== 'all' && t.category !== templateCategoryFilter) return false;
                    if (templateSearchQuery.trim()) {
                      const q = templateSearchQuery.toLowerCase();
                      return t.title?.toLowerCase().includes(q) || t.shortcut?.toLowerCase().includes(q) || t.content?.toLowerCase().includes(q);
                    }
                    return true;
                  })
                  .map((tmpl: any) => (
                    <div
                      key={tmpl.id}
                      onClick={() => handleApplyTemplate(tmpl)}
                      style={{
                        padding: '0.85rem 1rem',
                        borderRadius: '0.85rem',
                        backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#ffffff',
                        border: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)'}`,
                        boxShadow: isDark ? '0 2px 8px rgba(0,0,0,0.2)' : '0 2px 6px rgba(0,0,0,0.03)',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.4rem',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <strong style={{ fontSize: '0.84rem', color: isDark ? '#f8fafc' : '#0f172a', fontWeight: 800 }}>
                            {tmpl.title}
                          </strong>
                          {tmpl.shortcut && (
                            <span style={{
                              fontSize: '0.62rem',
                              fontWeight: 800,
                              padding: '0.1rem 0.4rem',
                              borderRadius: '0.4rem',
                              backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(3, 105, 161, 0.1)',
                              color: isDark ? '#38bdf8' : '#0369a1'
                            }}>
                              /{tmpl.shortcut}
                            </span>
                          )}
                        </div>
                        <span style={{
                          fontSize: '0.62rem',
                          textTransform: 'uppercase',
                          fontWeight: 700,
                          color: theme.textMuted
                        }}>
                          {tmpl.category}
                        </span>
                      </div>
                      <p style={{
                        margin: 0,
                        fontSize: '0.76rem',
                        color: theme.textSecondary,
                        lineHeight: 1.45,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden'
                      }}>
                        {tmpl.content}
                      </p>
                    </div>
                  ))
              )}
            </div>
            </div>
          </div>
        </div>
      )}

{showTemplateFormModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 14000,
            backgroundColor: isDark ? 'rgba(0, 0, 0, 0.75)' : 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            animation: 'fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
          onClick={() => {
            setShowTemplateFormModal(false);
            setTemplateFormDragY(0);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editingTemplate ? 'Edit Template Balasan' : 'Tambah Template Balasan'}
            data-mobile-bottom-sheet="true"
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              transform: `translateY(${templateFormDragY}px)`,
              transition: isTemplateFormDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              maxHeight: '90dvh',
              display: 'flex',
              flexDirection: 'column',
              padding: 0,
              backgroundColor: theme.surface,
              borderTop: `1px solid ${theme.borderStrong}`,
              borderTopLeftRadius: '1.5rem',
              borderTopRightRadius: '1.5rem',
              boxShadow: isDark ? '0 -12px 48px rgba(0, 0, 0, 0.6)' : '0 -10px 35px rgba(0, 0, 0, 0.12)',
              color: theme.textPrimary,
              boxSizing: 'border-box',
              width: '100%',
              overflow: 'visible'
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: '-64px',
                height: '64px',
                backgroundColor: theme.surface,
                pointerEvents: 'none'
              }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, maxHeight: '90dvh', paddingTop: '0.65rem', overflow: 'hidden', borderTopLeftRadius: '1.5rem', borderTopRightRadius: '1.5rem' }}>
            {/* Smooth Drag Handle Area (Touch & Mouse Drag to Dismiss) */}
            <div
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'center',
                padding: '0.35rem 0 0.75rem',
                flexShrink: 0,
                cursor: isTemplateFormDragging ? 'grabbing' : 'grab',
                touchAction: 'none',
                userSelect: 'none'
              }}
              onTouchStart={(e) => handleTemplateFormDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleTemplateFormDragMove(e.touches[0].clientY)}
              onTouchEnd={handleTemplateFormDragEnd}
              onMouseDown={(e) => handleTemplateFormDragStart(e.clientY)}
              onMouseMove={(e) => handleTemplateFormDragMove(e.clientY)}
              onMouseUp={handleTemplateFormDragEnd}
            >
              <div style={{
                width: '44px',
                height: '5px',
                borderRadius: '999px',
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.25)' : 'rgba(0, 0, 0, 0.18)'
              }} />
            </div>

            {/* Header (Clean, draggable, without X icon) */}
            <div
              style={{
                padding: '0.15rem 1.25rem 0.85rem',
                borderBottom: `1px solid ${theme.border}`,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.15rem',
                flexShrink: 0,
                cursor: isTemplateFormDragging ? 'grabbing' : 'grab',
                touchAction: 'none',
                userSelect: 'none'
              }}
              onTouchStart={(e) => handleTemplateFormDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleTemplateFormDragMove(e.touches[0].clientY)}
              onTouchEnd={handleTemplateFormDragEnd}
              onMouseDown={(e) => handleTemplateFormDragStart(e.clientY)}
              onMouseMove={(e) => handleTemplateFormDragMove(e.clientY)}
              onMouseUp={handleTemplateFormDragEnd}
            >
              <h3 style={{
                fontSize: '1rem',
                fontWeight: 800,
                color: theme.textPrimary,
                letterSpacing: '-0.02em',
                margin: 0
              }}>
                {editingTemplate ? 'Edit Template Balasan' : 'Tambah Template Balasan'}
              </h3>
              <span style={{ fontSize: '0.72rem', color: theme.textMuted }}>
                Konfigurasi pesan standar balasan cepat CS
              </span>
            </div>

            {/* Form */}
            <MobileSheetStack isDark={isDark}>
            <form onSubmit={handleSaveTemplate} style={{ padding: '1rem 1.25rem calc(1.5rem + env(safe-area-inset-bottom, 0px))', display: 'flex', flexDirection: 'column', gap: '0.85rem', overflowY: 'auto', overscrollBehavior: 'contain', WebkitOverflowScrolling: 'touch', maxHeight: '72dvh' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                  <label style={{ fontSize: '0.74rem', fontWeight: 800, color: theme.textSecondary }}>
                    Judul Template <span style={{ color: isDark ? '#fca5a5' : '#b91c1c' }}>*</span>
                  </label>
                  <span style={{ fontSize: '0.68rem', color: theme.textMuted }}>
                    {templateForm.title.length}/60
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={60}
                  value={templateForm.title}
                  onChange={e => setTemplateForm({ ...templateForm, title: e.target.value })}
                  placeholder="Contoh: Salam & Permintaan Screenshot Bukti"
                  required
                  style={{
                    width: '100%',
                    minHeight: '44px',
                    padding: '0.55rem 0.8rem',
                    borderRadius: '0.65rem',
                    backgroundColor: theme.cardAlt,
                    border: `1px solid ${theme.border}`,
                    color: theme.textPrimary,
                    fontSize: '0.82rem',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                <div>
                  <label style={{ fontSize: '0.74rem', fontWeight: 800, color: theme.textSecondary, display: 'block', marginBottom: '0.3rem' }}>
                    Shortcut
                  </label>
                  <div style={{ position: 'relative' }}>
                    <span style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: isDark ? '#38bdf8' : '#0369a1', fontWeight: 800, fontSize: '0.82rem' }}>
                      /
                    </span>
                    <input
                      type="text"
                      value={templateForm.shortcut}
                      onChange={e => setTemplateForm({ ...templateForm, shortcut: e.target.value.replace(/^\//, '').toLowerCase() })}
                      placeholder="salam"
                      style={{
                        width: '100%',
                        minHeight: '44px',
                        padding: '0.55rem 0.75rem 0.55rem 1.4rem',
                        borderRadius: '0.65rem',
                        backgroundColor: theme.cardAlt,
                        border: `1px solid ${theme.border}`,
                        color: theme.textPrimary,
                        fontSize: '0.82rem',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '0.74rem', fontWeight: 800, color: theme.textSecondary, display: 'block', marginBottom: '0.3rem' }}>
                    Kategori
                  </label>
                  <MobileCustomSelect
                    value={templateForm.category}
                    onChange={(val) => setTemplateForm({ ...templateForm, category: val })}
                    options={SUPPORT_TEMPLATE_CATEGORIES.map((opt) => ({ value: opt.value, label: opt.label }))}
                    title="Pilih Kategori Template"
                    triggerStyle={{ minHeight: '44px' }}
                    ariaLabel="Kategori Template"
                  />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                  <label style={{ fontSize: '0.74rem', fontWeight: 800, color: theme.textSecondary }}>
                    Isi Template Pesan <span style={{ color: isDark ? '#fca5a5' : '#b91c1c' }}>*</span>
                  </label>
                  <span style={{ fontSize: '0.65rem', color: theme.textMuted }}>
                    Klik tag di bawah untuk sisipkan
                  </span>
                </div>

                {/* Variable Tag Inserters */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginBottom: '0.45rem' }}>
                  {[
                    { tag: '{{merchant_name}}', label: 'Merchant' },
                    { tag: '{{store_name}}', label: 'Toko' },
                    { tag: '{{ticket_number}}', label: 'No Tiket' },
                    { tag: '{{agent_name}}', label: 'Staf CS' }
                  ].map(v => (
                    <button
                      key={v.tag}
                      type="button"
                      onClick={() => setTemplateForm((prev: any) => ({ ...prev, content: prev.content + v.tag }))}
                      style={{
                        minHeight: '44px',
                        padding: '0.35rem 0.65rem',
                        borderRadius: '0.45rem',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(3, 105, 161, 0.08)',
                        border: `1px dashed ${isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(3, 105, 161, 0.35)'}`,
                        color: isDark ? '#38bdf8' : '#0369a1',
                        cursor: 'pointer'
                      }}
                    >
                      + {v.tag}
                    </button>
                  ))}
                </div>

                <textarea
                  value={templateForm.content}
                  onChange={e => setTemplateForm({ ...templateForm, content: e.target.value })}
                  placeholder="Tulis draf pesan template di sini..."
                  rows={4}
                  required
                  style={{
                    width: '100%',
                    padding: '0.65rem',
                    borderRadius: '0.65rem',
                    backgroundColor: theme.cardAlt,
                    border: `1px solid ${theme.border}`,
                    color: theme.textPrimary,
                    fontSize: '0.82rem',
                    lineHeight: 1.45,
                    outline: 'none',
                    resize: 'vertical',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* Live Preview Box */}
              {templateForm.content.trim() && (
                <div style={{
                  padding: '0.65rem 0.8rem',
                  borderRadius: '0.65rem',
                  backgroundColor: isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(3, 105, 161, 0.05)',
                  border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.25)' : 'rgba(3, 105, 161, 0.2)'}`
                }}>
                  <span style={{ fontSize: '0.68rem', fontWeight: 800, color: isDark ? '#38bdf8' : '#0369a1', display: 'block', marginBottom: '0.2rem' }}>
                    Pratinjau Teks (Variabel Terisi):
                  </span>
                  <p style={{
                    margin: 0,
                    fontSize: '0.74rem',
                    color: theme.textPrimary,
                    lineHeight: 1.4,
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word'
                  }}>
                    {templateForm.content
                      .replace(/\{\{merchant_name\}\}/gi, 'Budi Santoso')
                      .replace(/\{\{store_name\}\}/gi, 'Fauna Paradise')
                      .replace(/\{\{ticket_number\}\}/gi, '#TCK-20260915-0812')
                      .replace(/\{\{agent_name\}\}/gi, currentUser?.name || 'Staf CS')}
                  </p>
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '0.4rem', borderTop: `1px solid ${theme.border}` }}>
                <label style={{ minHeight: '44px', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.76rem', color: theme.textPrimary, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={templateForm.is_active}
                    onChange={e => setTemplateForm({ ...templateForm, is_active: e.target.checked })}
                  />
                  <span>Template Aktif</span>
                </label>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <button
                    type="button"
                    onClick={() => setShowTemplateFormModal(false)}
                    style={{
                      minHeight: '44px',
                      padding: '0.5rem 0.95rem',
                      borderRadius: '0.55rem',
                      backgroundColor: 'transparent',
                      border: `1px solid ${theme.border}`,
                      color: theme.textSecondary,
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={savingTemplate}
                    style={{
                      minHeight: '44px',
                      padding: '0.5rem 1.15rem',
                      borderRadius: '0.55rem',
                      backgroundColor: '#0369a1',
                      border: 'none',
                      color: '#ffffff',
                      fontSize: '0.76rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      opacity: savingTemplate ? 0.6 : 1
                    }}
                  >
                    {savingTemplate && <RefreshCw size={13} className="animate-spin" />}
                    <span>{editingTemplate ? 'Simpan' : 'Tambah'}</span>
                  </button>
                </div>
              </div>
            </form>
            </MobileSheetStack>
            </div>
          </div>
        </div>
      )}

{showModerationConfirmModal && (
        <div
          className="animate-fade-in"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10000,
            backgroundColor: 'rgba(0, 0, 0, 0.78)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            animation: 'fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSubmittingModeration) {
              handleDismissBannedConfirmModal();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi Banned Permanen"
            data-mobile-bottom-sheet="true"
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              width: '100%',
              maxHeight: '90dvh',
              transform: `translateY(${bannedConfirmDragY}px)`,
              transition: isBannedConfirmDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              borderTopLeftRadius: '1.5rem',
              borderTopRightRadius: '1.5rem',
              backgroundColor: isDark ? '#0f172a' : '#ffffff',
              borderTop: `1px solid ${isDark ? 'rgba(239, 68, 68, 0.45)' : 'rgba(239, 68, 68, 0.25)'}`,
              boxShadow: isDark
                ? '0 -14px 48px rgba(0, 0, 0, 0.65), 0 -4px 20px rgba(239, 68, 68, 0.2)'
                : '0 -10px 40px rgba(0, 0, 0, 0.16)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'visible',
              boxSizing: 'border-box'
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: '-64px',
                height: '64px',
                backgroundColor: isDark ? '#0f172a' : '#ffffff',
                pointerEvents: 'none'
              }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, maxHeight: '90dvh', overflow: 'hidden', borderTopLeftRadius: '1.5rem', borderTopRightRadius: '1.5rem' }}>
            {/* Smooth Drag Handle Area (Touch & Mouse Drag to Dismiss) */}
            <div
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'center',
                padding: '0.55rem 0 0.35rem',
                flexShrink: 0,
                cursor: isBannedConfirmDragging ? 'grabbing' : 'grab',
                touchAction: 'none',
                userSelect: 'none'
              }}
              onTouchStart={(e) => handleBannedConfirmDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleBannedConfirmDragMove(e.touches[0].clientY)}
              onTouchEnd={handleBannedConfirmDragEnd}
              onMouseDown={(e) => handleBannedConfirmDragStart(e.clientY)}
              onMouseMove={(e) => handleBannedConfirmDragMove(e.clientY)}
              onMouseUp={handleBannedConfirmDragEnd}
            >
              <div style={{
                width: '38px',
                height: '4px',
                borderRadius: '999px',
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.22)' : 'rgba(0, 0, 0, 0.16)'
              }} />
            </div>

            {/* Modal Header Bar (Professional & Elegant Enterprise Grade) */}
            <div
              onTouchStart={(e) => handleBannedConfirmDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleBannedConfirmDragMove(e.touches[0].clientY)}
              onTouchEnd={handleBannedConfirmDragEnd}
              onMouseDown={(e) => handleBannedConfirmDragStart(e.clientY)}
              onMouseMove={(e) => handleBannedConfirmDragMove(e.clientY)}
              onMouseUp={handleBannedConfirmDragEnd}
              style={{
                padding: '0.65rem 1.25rem 0.9rem',
                background: isDark
                  ? 'linear-gradient(180deg, rgba(30, 41, 59, 0.7) 0%, rgba(15, 23, 42, 0.95) 100%)'
                  : 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)',
                borderBottom: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(226, 232, 240, 0.9)'}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                flexShrink: 0,
                position: 'relative',
                touchAction: 'none'
              }}
            >
              {(() => {
                const isItemConfirm = (bannedConfirmModalReport?.target_type === 'item') || (moderationModalReport?.target_type === 'item') || (moderationAction === 'item_banned');
                return (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flex: 1, minWidth: 0 }}>
                    <div style={{
                      width: '42px',
                      height: '42px',
                      borderRadius: '0.85rem',
                      background: isDark
                        ? 'linear-gradient(135deg, rgba(239, 68, 68, 0.25) 0%, rgba(185, 28, 28, 0.15) 100%)'
                        : 'linear-gradient(135deg, #fee2e2 0%, #fecaca 100%)',
                      border: `1px solid ${isDark ? 'rgba(239, 68, 68, 0.4)' : 'rgba(239, 68, 68, 0.3)'}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: isDark ? '#fca5a5' : '#b91c1c',
                      boxShadow: isDark
                        ? '0 4px 14px rgba(239, 68, 68, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.1)'
                        : '0 4px 12px rgba(239, 68, 68, 0.15)',
                      flexShrink: 0
                    }}>
                      <ShieldAlert size={22} style={{ filter: 'drop-shadow(0 2px 4px rgba(239, 68, 68, 0.3))' }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.15rem' }}>
                        <h3 style={{
                          margin: 0,
                          fontSize: '0.98rem',
                          fontWeight: 800,
                          color: theme.textPrimary,
                          letterSpacing: '-0.02em',
                          lineHeight: 1.25
                        }}>
                          {isItemConfirm ? 'Konfirmasi Banned Item' : 'Konfirmasi Banned Katalog'}
                        </h3>
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '0.12rem 0.5rem',
                          borderRadius: '999px',
                          backgroundColor: isDark ? 'rgba(239, 68, 68, 0.22)' : 'rgba(239, 68, 68, 0.12)',
                          border: `1px solid ${isDark ? 'rgba(239, 68, 68, 0.4)' : 'rgba(239, 68, 68, 0.25)'}`,
                          color: isDark ? '#fca5a5' : '#b91c1c',
                          fontSize: '0.65rem',
                          fontWeight: 800,
                          letterSpacing: '0.02em',
                          textTransform: 'uppercase',
                          whiteSpace: 'nowrap'
                        }}>
                          <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: isDark ? '#fca5a5' : '#b91c1c' }} />
                          Permanen
                        </span>
                      </div>
                      <p style={{
                        margin: 0,
                        fontSize: '0.72rem',
                        color: theme.textSecondary,
                        lineHeight: 1.3,
                        fontWeight: 500
                      }}>
                        {isItemConfirm
                          ? 'Penghapusan seketika & brankas forensik 90 hari (tanpa banding)'
                          : 'Tindakan sanksi fatal, tidak dapat dibatalkan kembali'}
                      </p>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Modal Content Body (Scrollable) */}
            {(() => {
              const isItemConfirm = (bannedConfirmModalReport?.target_type === 'item') || (moderationModalReport?.target_type === 'item') || (moderationAction === 'item_banned');
              const itemName = bannedConfirmModalReport?.item_name || bannedConfirmModalReport?.target_title || moderationModalReport?.item_name || moderationModalReport?.target_title;
              const storeTitle = bannedConfirmModalReport?.store_title || moderationModalReport?.store_title || 'Toko Katalog';
              const storeSlug = bannedConfirmModalReport?.store_slug || moderationModalReport?.store_slug;

              return (
                <div style={{
                  padding: '1.15rem 1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1rem',
                  overflowY: 'auto',
                  overscrollBehavior: 'contain',
                  WebkitOverflowScrolling: 'touch',
                  flex: 1
                }}>
                  {/* Target Metadata Card */}
                  <div style={{
                    padding: '0.9rem 1rem',
                    borderRadius: '0.85rem',
                    backgroundColor: isDark ? 'rgba(30, 41, 59, 0.6)' : 'rgba(254, 242, 242, 0.65)',
                    border: `1px solid ${isDark ? 'rgba(239, 68, 68, 0.25)' : 'rgba(239, 68, 68, 0.22)'}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.55rem'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.7rem', color: theme.textMuted, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        {isItemConfirm ? 'Profil Item Terlapor' : 'Profil Katalog Terlapor'}
                      </span>
                      <span style={{
                        fontSize: '0.68rem',
                        padding: '0.15rem 0.5rem',
                        borderRadius: '0.35rem',
                        backgroundColor: 'rgba(239, 68, 68, 0.12)',
                        color: isDark ? '#fca5a5' : '#b91c1c',
                        fontWeight: 800,
                        letterSpacing: '0.02em',
                        fontFamily: 'monospace',
                        flexShrink: 0
                      }}>
                        #{bannedConfirmModalReport?.report_number || moderationModalReport?.report_number || '-'}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
                      <div style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '0.6rem',
                        backgroundColor: 'rgba(239, 68, 68, 0.12)',
                        border: '1px solid rgba(239, 68, 68, 0.25)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: isDark ? '#fca5a5' : '#b91c1c',
                        flexShrink: 0,
                        marginTop: '2px'
                      }}>
                        {isItemConfirm ? <Package size={17} /> : <Store size={17} />}
                      </div>

                      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                        <div style={{
                          fontSize: '0.94rem',
                          fontWeight: 800,
                          color: theme.textPrimary,
                          lineHeight: 1.35,
                          wordBreak: 'break-word',
                          overflowWrap: 'break-word',
                          letterSpacing: '-0.01em'
                        }}>
                          {isItemConfirm ? (itemName || ('Item ID: ' + (bannedConfirmModalReport?.target_id || moderationModalReport?.target_id || '-'))) : storeTitle}
                        </div>

                        {isItemConfirm ? (
                          <div style={{ fontSize: '0.72rem', color: theme.textSecondary, lineHeight: 1.3 }}>
                            Dari Toko: <strong>{storeTitle}</strong> {storeSlug && <span style={{ fontFamily: 'monospace' }}>({storeSlug})</span>}
                          </div>
                        ) : storeSlug && (
                          <div style={{
                            fontSize: '0.74rem',
                            color: theme.textSecondary,
                            fontFamily: 'monospace',
                            wordBreak: 'break-all',
                            lineHeight: 1.3
                          }}>
                            catavor.com/{storeSlug}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Warning List */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                    <span style={{ fontSize: '0.76rem', fontWeight: 800, color: theme.textPrimary }}>
                      Dampak langsung dari eksekusi sanksi banned ini:
                    </span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {isItemConfirm ? (
                        <>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.76rem', color: theme.textSecondary, lineHeight: 1.4 }}>
                            <Trash2 size={14} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
                            <span><strong>Soft-Delete &amp; Lenyap dari Inventaris Toko:</strong> Item langsung dinonaktifkan dan dihapus dari etalase publik serta dashboard merchant (tidak akan tampil di tab Semua, Aktif, maupun Diarsipkan).</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.76rem', color: theme.textSecondary, lineHeight: 1.4 }}>
                            <CheckCircle2 size={14} style={{ color: '#10b981', flexShrink: 0, marginTop: '2px' }} />
                            <span><strong>Pemulihan Kuota &amp; Storage Seketika:</strong> Kuota item toko langsung kembali tersedia dan kapasitas storage dibebaskan (0 byte terhitung untuk merchant) sehingga toko tidak dirugikan.</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.76rem', color: theme.textSecondary, lineHeight: 1.4 }}>
                            <Database size={14} style={{ color: '#38bdf8', flexShrink: 0, marginTop: '2px' }} />
                            <span><strong>Vault Forensik Kepatuhan 90 Hari (UU ITE &amp; PP 71/2019):</strong> Berkas bukti digital dan media fisik item diamankan di brankas forensik selama 90 hari sebelum pemusnahan permanen (hard-purge).</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.76rem', color: theme.textSecondary, lineHeight: 1.4 }}>
                            <Lock size={14} style={{ color: '#f59e0b', flexShrink: 0, marginTop: '2px' }} />
                            <span><strong>Keputusan Final Tanpa Banding:</strong> Pemilik toko menerima notifikasi penetapan sanksi fatal tanpa hak pengajuan banding (<em>No Right to Appeal</em>).</span>
                          </div>
                        </>
                      ) : (
                        <>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.76rem', color: theme.textSecondary, lineHeight: 1.4 }}>
                            <Trash2 size={14} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
                            <span><strong>Purge Data Profil &amp; Produk:</strong> Seluruh data produk, etalase, galeri foto, dan media fisik katalog akan dihapus/dibersihkan dari platform.</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.76rem', color: theme.textSecondary, lineHeight: 1.4 }}>
                            <Lock size={14} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
                            <span><strong>Penguncian Slug Permanen:</strong> Slug <code style={{ wordBreak: 'break-all' }}>{storeSlug}</code> didaftarkan ke tabel <em>blacklisted_slugs</em> dan tidak dapat didaftarkan ulang.</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.76rem', color: theme.textSecondary, lineHeight: 1.4 }}>
                            <Globe size={14} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
                            <span><strong>Respons 404 Server Publik:</strong> Pengunjung yang membuka alamat URL ini akan menerima tampilan Error 404 Default Platform.</span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Acknowledgment Checkbox */}
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '0.6rem',
                      padding: '0.7rem 0.85rem',
                      borderRadius: '0.75rem',
                      backgroundColor: isDark ? 'rgba(239, 68, 68, 0.08)' : 'rgba(254, 242, 242, 0.8)',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      cursor: 'pointer',
                      userSelect: 'none'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={bannedConfirmAcknowledged}
                      onChange={(e) => setBannedConfirmAcknowledged(e.target.checked)}
                      style={{ marginTop: '3px', accentColor: '#ef4444', cursor: 'pointer' }}
                    />
                    <span style={{ fontSize: '0.73rem', fontWeight: 700, color: theme.textPrimary, lineHeight: 1.4 }}>
                      {isItemConfirm
                        ? 'Saya telah memeriksa bukti investigasi dan mengonfirmasi tindakan Banned Permanen pada item ini.'
                        : 'Saya telah memeriksa bukti investigasi dan mengonfirmasi tindakan Banned Permanen katalog ini.'}
                    </span>
                  </label>
                </div>
              );
            })()}

            {/* Modal Bottom Buttons (Clean footer without X icon on top) */}
            <div style={{
              display: 'flex',
              gap: '0.65rem',
              padding: '0.85rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px))',
              borderTop: `1px solid ${theme.border}`,
              backgroundColor: isDark ? 'rgba(15, 23, 42, 0.95)' : 'rgba(255, 255, 255, 0.95)',
              flexShrink: 0
            }}>
              <button
                type="button"
                disabled={isSubmittingModeration}
                onClick={handleDismissBannedConfirmModal}
                style={{
                  flex: 1,
                  minHeight: '44px',
                  padding: '0.78rem 1rem',
                  borderRadius: '0.75rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#f1f5f9',
                  color: theme.textSecondary,
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: isSubmittingModeration ? 'not-allowed' : 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={!bannedConfirmAcknowledged || isSubmittingModeration}
                onClick={() => {
                  if (!bannedConfirmAcknowledged || isSubmittingModeration) return;
                  const reportId = moderationModalReport?.id;
                  handleDismissBannedConfirmModal();
                  if (reportId) {
                    handleUpdateReportStatus(
                      reportId,
                      moderationStatus,
                      moderationAction,
                      moderationNotes,
                      true,
                      moderationOfficialReason,
                      moderationSuspendDays
                    );
                  }
                }}
                style={{
                  flex: 1.25,
                  minHeight: '44px',
                  padding: '0.78rem 1rem',
                  borderRadius: '0.75rem',
                  border: 'none',
                  backgroundColor: bannedConfirmAcknowledged ? '#dc2626' : (isDark ? '#334155' : '#cbd5e1'),
                  color: bannedConfirmAcknowledged ? '#ffffff' : (isDark ? '#94a3b8' : '#475569'),
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  cursor: (!bannedConfirmAcknowledged || isSubmittingModeration) ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  whiteSpace: 'nowrap',
                  boxShadow: bannedConfirmAcknowledged ? '0 4px 16px rgba(220, 38, 38, 0.35)' : 'none',
                  transition: 'all 0.18s ease'
                }}
              >
                {isSubmittingModeration ? (
                  <RefreshCw size={14} className="animate-spin" />
                ) : (
                  <ShieldAlert size={14} />
                )}
                <span>{((bannedConfirmModalReport?.target_type === 'item') || (moderationModalReport?.target_type === 'item') || (moderationAction === 'item_banned')) ? 'Ya, Banned & Hapus Item' : 'Ya, Banned Katalog'}</span>
              </button>
            </div>
            </div>
          </div>
        </div>
      )}

{showResetRekberConfirmModal && (
        <div
          onClick={() => {
            setShowResetRekberConfirmModal(false);
            setResetRekberSheetDragY(0);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            backdropFilter: 'blur(6px)',
            zIndex: 10050,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center'
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Reset Konfigurasi Rekber Syariah"
            data-mobile-bottom-sheet="true"
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              width: '100%',
              maxHeight: '90dvh',
              backgroundColor: theme.surface,
              borderTop: `1px solid ${theme.border}`,
              borderTopLeftRadius: '1.5rem',
              borderTopRightRadius: '1.5rem',
              paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))',
              overflow: 'visible',
              transform: `translateY(${resetRekberSheetDragY}px)`,
              transition: isResetRekberDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              boxShadow: '0 -12px 36px rgba(0,0,0,0.35)'
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: '-64px',
                height: '64px',
                backgroundColor: theme.surface,
                pointerEvents: 'none'
              }}
            />
            {/* Drag Handle & Header (Clean, No X button) */}
            <div
              onTouchStart={(e) => {
                resetRekberStartYRef.current = e.touches[0].clientY;
                setIsResetRekberDragging(true);
              }}
              onTouchMove={(e) => {
                if (!isResetRekberDragging) return;
                const delta = e.touches[0].clientY - resetRekberStartYRef.current;
                setResetRekberSheetDragY(delta > 0 ? delta : -24 * (1 - Math.exp(delta / 120)));
              }}
              onTouchEnd={() => {
                if (!isResetRekberDragging) return;
                setIsResetRekberDragging(false);
                if (resetRekberSheetDragY >= 70) {
                  setShowResetRekberConfirmModal(false);
                }
                setResetRekberSheetDragY(0);
              }}
              style={{
                touchAction: 'none',
                padding: '0.65rem 1.25rem 0.9rem 1.25rem',
                borderBottom: `1px solid ${theme.border}`
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.75rem' }}>
                <div style={{ width: '40px', height: '4px', borderRadius: '9999px', backgroundColor: isDark ? 'rgba(255,255,255,0.2)' : '#cbd5e1' }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '0.7rem', backgroundColor: 'rgba(245, 158, 11, 0.14)', color: isDark ? '#fbbf24' : '#92400e', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <AlertTriangle size={19} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800, color: theme.textPrimary }}>
                    Reset Konfigurasi Rekber Syariah?
                  </h3>
                  <div style={{ fontSize: '0.72rem', color: theme.textMuted }}>
                    Kembalikan seluruh template ke standar pabrik
                  </div>
                </div>
              </div>
            </div>

            <div style={{ padding: '1rem 1.25rem', overflowY: 'auto', overscrollBehavior: 'contain', WebkitOverflowScrolling: 'touch' }}>
              <p style={{ margin: 0, fontSize: '0.84rem', lineHeight: 1.55, color: theme.textSecondary }}>
                Nomor WA partner, nama partner, URL resmi, logo, serta ke-7 template pesan per kategori akan dikembalikan ke standar resmi rekbersyariah.com.
              </p>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', padding: '0 1.25rem' }}>
              <button
                type="button"
                onClick={() => {
                  setShowResetRekberConfirmModal(false);
                  setResetRekberSheetDragY(0);
                }}
                style={{
                  flex: 1,
                  minHeight: '44px',
                  borderRadius: '0.7rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: 'transparent',
                  color: theme.textSecondary,
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={executeResetRekberDefaults}
                disabled={savingSettings}
                style={{
                  flex: 1,
                  minHeight: '44px',
                  borderRadius: '0.7rem',
                  border: 'none',
                  backgroundColor: '#b45309',
                  color: '#ffffff',
                  fontSize: '0.85rem',
                  fontWeight: 800,
                  cursor: savingSettings ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem'
                }}
              >
                <RotateCcw size={15} />
                <span>Ya, Reset Default</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default MobilePlatformOverlaySheets;
