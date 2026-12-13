import React, { useState } from 'react';
import { buildCouponInputProps } from '../../../shared/coupon/couponInputProps';
import { AuthenticatedProofImage } from '../../../shared/finance/AuthenticatedProofImage';
import { CouponPlanScopePicker } from '../../../shared/finance/CouponPlanScopePicker';
import { GatewaySyncFeedbackBanner, UninitializedGatewayOrderNotice } from '../../../shared/finance/GatewayCheckoutExperience';
import { ImpactConfirmDialog } from '../../../shared/admin/ImpactConfirmDialog';
import { resolveStoreDisplayWhatsApp } from '../../../shared/whatsapp/quickStoreWhatsApp';
import { formatPhoneNumber } from '../constants/catalogDomainConstants';
import { DesktopCustomSelect } from '../components/DesktopCustomSelect';
import { Activity, AlertCircle, AlertTriangle, Check, CheckCircle2, Copy, CreditCard, Database, DollarSign, ExternalLink, Eye, Globe, Info, Layers, Loader2, Lock, Package, Phone, QrCode, RefreshCw, RotateCcw, Search, ShieldAlert, SlidersHorizontal, Sparkles, Store, Tag, Trash2, X, XCircle, Zap, ZoomIn } from 'lucide-react';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface PlatformOverlayModalsProps {
  actionLoading: any;
  activeFilterModal: any;
  adminSyncFeedback: any;
  availableCategories: any[];
  availablePriorities: any[];
  bannedConfirmAcknowledged: any;
  bannedConfirmModalReport: any;
  canManageFinance: any;
  cannedTemplates: any[];
  confirmPortalAction: any;
  couponForm: any;
  couponPlanOptions: any[];
  crudDropdownPicker: any;
  currentUser: any;
  describeSubscriptionOrder: (...args: any[]) => any;
  editingCoupon: any;
  editingTemplate: any;
  executeResetRekberDefaults: (...args: any[]) => any;
  executingConfirmPortalAction: any;
  expandedDropdownInfoValue: any;
  filterSearchQuery: any;
  filterSheetDragY: any;
  googleSettings: any;
  handleApplyTemplate: (...args: any[]) => any;
  handleDismissBannedConfirmModal: (...args: any[]) => any;
  handleFilterSheetDragEnd: (...args: any[]) => any;
  handleFilterSheetDragMove: (...args: any[]) => any;
  handleFilterSheetDragStart: (...args: any[]) => any;
  handleNavigateToTemplatesMaster: (...args: any[]) => any;
  handleSaveCoupon: (...args: any[]) => any;
  handleSaveTemplate: (...args: any[]) => any;
  handleSyncOrderWithAulaa: (...args: any[]) => any;
  handleTemplateSheetDragEnd: (...args: any[]) => any;
  handleTemplateSheetDragMove: (...args: any[]) => any;
  handleTemplateSheetDragStart: (...args: any[]) => any;
  handleUpdateOrderStatus: (...args: any[]) => any;
  handleUpdateReportStatus: (...args: any[]) => any;
  handleUpdateTicketStatus: (...args: any[]) => any;
  isDark: any;
  isFilterSheetDragging: any;
  isSubmittingModeration: any;
  isTemplateSheetDragging: any;
  loadingCouponPlans: any;
  loadingTemplates: any;
  moderationAction: any;
  moderationModalReport: any;
  moderationNotes: any;
  moderationOfficialReason?: string;
  moderationStatus: any;
  moderationSuspendDays?: number;
  openAttachmentLightbox: (...args: any[]) => any;
  rejectReasonInput: string;
  rejectingOrder: any;
  savingCoupon: any;
  savingSettings: any;
  savingTemplate: any;
  selectedProofOrder: any;
  selectedTicket: any;
  setActiveFilterModal: FlexibleSetter;
  setAdminSyncFeedback: FlexibleSetter;
  setBannedConfirmAcknowledged: FlexibleSetter;
  setConfirmPortalAction: FlexibleSetter;
  setCouponForm: FlexibleSetter;
  setCrudDropdownPicker: FlexibleSetter;
  setExecutingConfirmPortalAction: FlexibleSetter;
  setExpandedDropdownInfoValue: FlexibleSetter;
  setFilterSearchQuery: FlexibleSetter;
  setRejectReasonInput: FlexibleSetter;
  setRejectingOrder: FlexibleSetter;
  setSelectedProofOrder: FlexibleSetter;
  setShowCouponModal: FlexibleSetter;
  setShowFooterStatusMenu: FlexibleSetter;
  setShowResetRekberConfirmModal: FlexibleSetter;
  setShowTemplateFormModal: FlexibleSetter;
  setShowTemplateModal: FlexibleSetter;
  setStatusSheetDragY: FlexibleSetter;
  setTemplateCategoryFilter: FlexibleSetter;
  setTemplateForm: FlexibleSetter;
  setTemplateSearchQuery: FlexibleSetter;
  setTemplateSheetDragY: FlexibleSetter;
  setTicketCategoryFilter: FlexibleSetter;
  setTicketPriorityFilter: FlexibleSetter;
  showCouponModal: any;
  showFooterStatusMenu: any;
  showModerationConfirmModal: any;
  showResetRekberConfirmModal: any;
  showTemplateFormModal: any;
  showTemplateModal: any;
  showToast: (...args: any[]) => any;
  syncingOrderId: any;
  templateCategoryFilter: any;
  templateForm: any;
  templateSearchQuery: any;
  templateSheetDragY: any;
  theme: any;
  ticketCategoryFilter: any;
  ticketPriorityFilter: any;
  tickets: any[];
  token: any;
}

export const PlatformOverlayModals: React.FC<PlatformOverlayModalsProps> = ({
  actionLoading,
  activeFilterModal,
  adminSyncFeedback,
  availableCategories,
  availablePriorities,
  bannedConfirmAcknowledged,
  bannedConfirmModalReport,
  canManageFinance,
  cannedTemplates,
  confirmPortalAction,
  couponForm,
  couponPlanOptions,
  crudDropdownPicker,
  currentUser,
  describeSubscriptionOrder,
  editingCoupon,
  editingTemplate,
  executeResetRekberDefaults,
  executingConfirmPortalAction,
  expandedDropdownInfoValue,
  filterSearchQuery,
  filterSheetDragY,
  googleSettings,
  handleApplyTemplate,
  handleDismissBannedConfirmModal,
  handleFilterSheetDragEnd,
  handleFilterSheetDragMove,
  handleFilterSheetDragStart,
  handleNavigateToTemplatesMaster,
  handleSaveCoupon,
  handleSaveTemplate,
  handleSyncOrderWithAulaa,
  handleTemplateSheetDragEnd,
  handleTemplateSheetDragMove,
  handleTemplateSheetDragStart,
  handleUpdateOrderStatus,
  handleUpdateReportStatus,
  handleUpdateTicketStatus,
  isDark,
  isFilterSheetDragging,
  isSubmittingModeration,
  isTemplateSheetDragging,
  loadingCouponPlans,
  loadingTemplates,
  moderationAction,
  moderationModalReport,
  moderationNotes,
  moderationOfficialReason = '',
  moderationStatus,
  moderationSuspendDays = 7,
  openAttachmentLightbox,
  rejectReasonInput,
  rejectingOrder,
  savingCoupon,
  savingSettings,
  savingTemplate,
  selectedProofOrder,
  selectedTicket,
  setActiveFilterModal,
  setAdminSyncFeedback,
  setBannedConfirmAcknowledged,
  setConfirmPortalAction,
  setCouponForm,
  setCrudDropdownPicker,
  setExecutingConfirmPortalAction,
  setExpandedDropdownInfoValue,
  setFilterSearchQuery,
  setRejectReasonInput,
  setRejectingOrder,
  setSelectedProofOrder,
  setShowCouponModal,
  setShowFooterStatusMenu,
  setShowResetRekberConfirmModal,
  setShowTemplateFormModal,
  setShowTemplateModal,
  setStatusSheetDragY,
  setTemplateCategoryFilter,
  setTemplateForm,
  setTemplateSearchQuery,
  setTemplateSheetDragY,
  setTicketCategoryFilter,
  setTicketPriorityFilter,
  showCouponModal,
  showFooterStatusMenu,
  showModerationConfirmModal,
  showResetRekberConfirmModal,
  showTemplateFormModal,
  showTemplateModal,
  showToast,
  syncingOrderId,
  templateCategoryFilter,
  templateForm,
  templateSearchQuery,
  templateSheetDragY,
  theme,
  ticketCategoryFilter,
  ticketPriorityFilter,
  tickets,
  token,
}) => {
  const [pendingProofConfirm, setPendingProofConfirm] = useState<{
    order: any;
    desc: any;
    targetStatus: 'active' | 'pending_verification';
  } | null>(null);

  return (
    <>
      {crudDropdownPicker && (
        <div 
          id="desktop-crud-dropdown-overlay"
          style={{ 
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 11000,
            backgroundColor: isDark ? 'rgba(0, 0, 0, 0.75)' : 'rgba(15, 23, 42, 0.5)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
            animation: 'fadeIn 0.18s ease-out'
          }}
          onClick={() => setCrudDropdownPicker(null)}
        >
          <div 
            id="desktop-crud-dropdown-panel"
            role="dialog"
            aria-modal="true"
            aria-label={crudDropdownPicker.title || 'Pilih opsi'}
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: theme.surface,
              border: `1px solid ${theme.borderStrong || theme.border}`,
              borderRadius: '1.25rem',
              boxShadow: isDark ? '0 25px 50px -12px rgba(0, 0, 0, 0.65)' : '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              width: '100%',
              maxWidth: '560px',
              maxHeight: '85vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              animation: 'scaleUp 0.18s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
          >
            {/* Header with Title, Icon, Subtitle, and Clean Close Button */}
            <div style={{
              padding: '1.1rem 1.25rem',
              borderBottom: `1px solid ${theme.border}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.01)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                {crudDropdownPicker.icon ? (
                  <div style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '0.75rem',
                    backgroundColor: 'rgba(245, 158, 11, 0.12)',
                    border: '1px solid rgba(245, 158, 11, 0.25)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#f59e0b',
                    flexShrink: 0
                  }}>
                    <crudDropdownPicker.icon size={20} />
                  </div>
                ) : (
                  <div style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '0.75rem',
                    backgroundColor: 'rgba(245, 158, 11, 0.12)',
                    border: '1px solid rgba(245, 158, 11, 0.25)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#f59e0b',
                    flexShrink: 0
                  }}>
                    <Layers size={20} />
                  </div>
                )}
                <div style={{ minWidth: 0 }}>
                  <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: theme.textPrimary, lineHeight: 1.3 }}>
                    {crudDropdownPicker.title}
                  </h3>
                  {crudDropdownPicker.subtitle && (
                    <p style={{ margin: '0.15rem 0 0', fontSize: '0.75rem', color: theme.textSecondary, lineHeight: 1.35 }}>
                      {crudDropdownPicker.subtitle}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setCrudDropdownPicker(null)}
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '0.65rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#f1f5f9',
                  color: theme.textSecondary,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  flexShrink: 0
                }}
                title="Tutup (Esc)"
              >
                <X size={16} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div style={{
              padding: '0.85rem 1.15rem 1.15rem',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem',
              maxHeight: 'calc(85vh - 90px)'
            }}>
              {crudDropdownPicker.options.map((opt: any) => {
                const isSelected = crudDropdownPicker.selectedValue === opt.value;
                const isInfoExpanded = expandedDropdownInfoValue === opt.value;
                const explanationText = opt.info || opt.desc;
                const OptIcon = opt.icon;

                return (
                  <div key={String(opt.value)} style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <button
                      type="button"
                      style={{
                        width: '100%',
                        padding: '0.85rem 1rem',
                        borderRadius: '0.85rem',
                        border: `1.5px solid ${isSelected ? '#f59e0b' : (opt.isAction ? 'var(--primary, #f59e0b)' : theme.border)}`,
                        borderStyle: opt.isAction ? 'dashed' : 'solid',
                        backgroundColor: isSelected 
                          ? (isDark ? 'rgba(245, 158, 11, 0.14)' : 'rgba(245, 158, 11, 0.08)')
                          : (isDark ? 'rgba(255,255,255,0.02)' : '#ffffff'),
                        color: theme.textPrimary,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.85rem',
                        textAlign: 'left',
                        transition: 'all 0.15s ease'
                      }}
                      onClick={() => {
                        crudDropdownPicker.onSelect(opt.value);
                        setCrudDropdownPicker(null);
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0, flex: 1 }}>
                        {OptIcon && (
                          <div style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '0.65rem',
                            backgroundColor: isSelected 
                              ? 'rgba(245, 158, 11, 0.2)' 
                              : (isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)'),
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: isSelected ? '#f59e0b' : (opt.badgeColor || theme.textSecondary),
                            flexShrink: 0
                          }}>
                            <OptIcon size={18} />
                          </div>
                        )}
                        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1, gap: '0.2rem' }}>
                          <div style={{
                            fontSize: '0.88rem',
                            fontWeight: isSelected || opt.isAction ? 800 : 700,
                            color: isSelected || opt.isAction ? '#f59e0b' : theme.textPrimary,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            flexWrap: 'wrap'
                          }}>
                            <span>{opt.label}</span>
                            {opt.badge && (
                              <span style={{
                                fontSize: '0.64rem',
                                padding: '0.12rem 0.45rem',
                                borderRadius: '0.35rem',
                                fontWeight: 800,
                                backgroundColor: opt.badgeColor ? `${opt.badgeColor}22` : (isSelected ? 'rgba(245, 158, 11, 0.25)' : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)')),
                                color: opt.badgeColor || (isSelected ? '#f59e0b' : theme.textSecondary),
                                border: `1px solid ${opt.badgeColor ? `${opt.badgeColor}44` : theme.border}`
                              }}>
                                {opt.badge}
                              </span>
                            )}
                          </div>
                          {opt.desc && (
                            <span style={{
                              color: theme.textSecondary,
                              fontSize: '0.74rem',
                              lineHeight: 1.35
                            }}>
                              {opt.desc}
                            </span>
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexShrink: 0 }}>
                        {explanationText && (
                          <div
                            role="button"
                            tabIndex={0}
                            title="Klik untuk melihat penjelasan detail"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedDropdownInfoValue((prev: string | null) => prev === opt.value ? null : opt.value);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.stopPropagation();
                                setExpandedDropdownInfoValue((prev: string | null) => prev === opt.value ? null : opt.value);
                              }
                            }}
                            style={{
                              width: '26px',
                              height: '26px',
                              borderRadius: '50%',
                              border: `1px solid ${isInfoExpanded ? (isDark ? 'rgba(56, 189, 248, 0.5)' : 'rgba(2, 132, 199, 0.4)') : (isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)')}`,
                              backgroundColor: isInfoExpanded 
                                ? (isDark ? 'rgba(56, 189, 248, 0.2)' : 'rgba(2, 132, 199, 0.12)') 
                                : (isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'),
                              color: isInfoExpanded ? (isDark ? '#38bdf8' : '#0284c7') : theme.textMuted,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <Info size={14} />
                          </div>
                        )}

                        <div style={{
                          width: '20px',
                          height: '20px',
                          borderRadius: '50%',
                          border: `2px solid ${isSelected ? '#f59e0b' : (theme.borderStrong || theme.border)}`,
                          backgroundColor: isSelected ? '#f59e0b' : 'transparent',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}>
                          {isSelected && (
                            <Check size={12} strokeWidth={3.5} style={{ color: '#000000' }} />
                          )}
                        </div>
                      </div>
                    </button>

                    {explanationText && isInfoExpanded && (
                      <div style={{
                        padding: '0.65rem 0.85rem',
                        borderRadius: '0.65rem',
                        backgroundColor: isDark ? 'rgba(15, 23, 42, 0.7)' : 'rgba(241, 245, 249, 0.95)',
                        border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(2, 132, 199, 0.25)'}`,
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.55rem',
                        fontSize: '0.74rem',
                        lineHeight: 1.45,
                        color: theme.textSecondary,
                        boxShadow: '0 4px 12px rgba(0,0,0,0.06)'
                      }}>
                        <Info size={15} style={{ color: isDark ? '#38bdf8' : '#0284c7', flexShrink: 0, marginTop: '2px' }} />
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 800, color: theme.textPrimary, marginBottom: '0.15rem' }}>
                            Penjelasan Tindakan:
                          </div>
                          <div>{explanationText}</div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {selectedProofOrder && (() => {
        const desc = describeSubscriptionOrder(selectedProofOrder);
        return (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: theme.modalOverlay,
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              zIndex: 99999,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1.5rem'
            }}
            onClick={() => setSelectedProofOrder(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Detail pesanan dan bukti pembayaran"
              onClick={e => e.stopPropagation()}
              style={{
                maxWidth: '760px',
                width: '100%',
                maxHeight: '90vh',
                backgroundColor: theme.modalBg,
                borderRadius: '1.25rem',
                border: `1px solid ${theme.borderStrong}`,
                boxShadow: theme.shadow,
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden'
              }}
            >
              {/* Modal Header */}
              <div style={{
                padding: '1.15rem 1.5rem',
                borderBottom: `1px solid ${theme.border}`,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '1rem',
                backgroundColor: theme.surface
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '0.75rem',
                    backgroundColor: desc.configBadge.bg,
                    border: `1px solid ${desc.configBadge.border}`,
                    color: desc.configBadge.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    {desc.configType === 'gateway_aulaa' ? <Zap size={20} /> : desc.configType === 'manual_qris' ? <QrCode size={20} /> : desc.configType === 'coupon_free' ? <Tag size={20} /> : <CreditCard size={20} />}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <h4 style={{ margin: 0, color: theme.textPrimary, fontSize: '1rem', fontWeight: 800 }}>
                        Detail &amp; Verifikasi Pesanan #{desc.orderNumber}
                      </h4>
                      <span style={{
                        padding: '0.18rem 0.55rem',
                        borderRadius: '999px',
                        fontSize: '0.66rem',
                        fontWeight: 800,
                        backgroundColor: desc.statusMeta.bg,
                        color: desc.statusMeta.color,
                        border: `1px solid ${desc.statusMeta.border}`
                      }}>
                        {desc.statusMeta.label}
                      </span>
                    </div>
                    <span style={{ fontSize: '0.76rem', color: theme.textSecondary }}>
                      {desc.configBadge.label} • {desc.subChannelLabel}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedProofOrder(null)}
                  style={{
                    background: theme.cardAlt,
                    border: `1px solid ${theme.border}`,
                    color: theme.textSecondary,
                    borderRadius: '0.55rem',
                    width: '34px',
                    height: '34px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    flexShrink: 0
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Scrollable Modal Body */}
              <div style={{
                padding: '1.35rem 1.5rem',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '1.15rem'
              }}>
                {/* Section 1 & 2: Two-Column Grid (Store/Customer + Billing Breakdown) */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
                  {/* 1. Identitas Toko & Pelanggan */}
                  <div style={{
                    padding: '1rem 1.15rem',
                    borderRadius: '0.9rem',
                    backgroundColor: theme.cardAlt,
                    border: `1px solid ${theme.border}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.6rem'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, color: isDark ? '#38bdf8' : '#0284c7', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        1. Identitas Toko &amp; Pelanggan
                      </span>
                      <Store size={15} color={isDark ? '#38bdf8' : '#0284c7'} />
                    </div>
                    <div style={{ fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '0.38rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                        <span style={{ color: theme.textSecondary }}>Nama Toko:</span>
                        <strong style={{ color: theme.textPrimary, textAlign: 'right' }}>{desc.storeName}</strong>
                      </div>
                      {desc.storeSlug && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                          <span style={{ color: theme.textSecondary }}>Slug Katalog:</span>
                          <a
                            href={`/${desc.storeSlug}`}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: isDark ? '#38bdf8' : '#0284c7', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                          >
                            <span>/{desc.storeSlug}</span>
                            <ExternalLink size={12} />
                          </a>
                        </div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                        <span style={{ color: theme.textSecondary }}>Nama Pemilik / Akun:</span>
                        <strong style={{ color: theme.textPrimary, textAlign: 'right' }}>{desc.customerName}</strong>
                      </div>
                      {desc.customerEmail && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                          <span style={{ color: theme.textSecondary }}>Email Terdaftar:</span>
                          <span style={{ color: theme.textPrimary, textAlign: 'right' }}>{desc.customerEmail}</span>
                        </div>
                      )}
                      {(() => {
                        const wa = resolveStoreDisplayWhatsApp(desc.customerPhone);
                        return (
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                            <span style={{ color: theme.textSecondary }}>Nomor WhatsApp:</span>
                            <strong style={{ color: theme.textPrimary, textAlign: 'right' }}>
                              {wa ? `${wa.displayText}${wa.extraCount > 0 ? ` (+${wa.extraCount})` : ''}` : '-'}
                            </strong>
                          </div>
                        );
                      })()}
                    </div>
                    {(() => {
                      const wa = resolveStoreDisplayWhatsApp(desc.customerPhone);
                      if (!wa) return null;
                      return (
                        <div style={{ paddingTop: '0.35rem', borderTop: `1px solid ${theme.border}`, display: 'flex', justifyContent: 'flex-end' }}>
                          <a
                            href={`https://wa.me/${wa.cleanDigits}`}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              padding: '0.35rem 0.75rem',
                              borderRadius: '0.5rem',
                              backgroundColor: 'rgba(16, 185, 129, 0.14)',
                              border: '1px solid rgba(16, 185, 129, 0.35)',
                              color: isDark ? '#34d399' : '#059669',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              textDecoration: 'none',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem'
                            }}
                          >
                            <Phone size={12} />
                            <span>Hubungi WhatsApp Merchant</span>
                          </a>
                        </div>
                      );
                    })()}
                  </div>

                  {/* 2. Rincian Paket & Tagihan */}
                  <div style={{
                    padding: '1rem 1.15rem',
                    borderRadius: '0.9rem',
                    backgroundColor: theme.cardAlt,
                    border: `1px solid ${theme.border}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.6rem'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#10b981', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        2. Rincian Paket &amp; Tagihan
                      </span>
                      <DollarSign size={15} color="#10b981" />
                    </div>
                    <div style={{ fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '0.38rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                        <span style={{ color: theme.textSecondary }}>Paket Langganan:</span>
                        <strong style={{ color: isDark ? '#34d399' : '#059669' }}>{desc.planLabel}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                        <span style={{ color: theme.textSecondary }}>Harga Dasar Paket:</span>
                        <span style={{ color: theme.textPrimary }}>Rp {desc.originalAmount.toLocaleString('id-ID')}</span>
                      </div>
                      {desc.discountAmount > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                          <span style={{ color: theme.textSecondary }}>Potongan Kupon {desc.couponCode ? `(${desc.couponCode})` : ''}:</span>
                          <strong style={{ color: '#10b981' }}>-Rp {desc.discountAmount.toLocaleString('id-ID')}</strong>
                        </div>
                      )}
                      {desc.configType === 'manual_bank' && desc.uniqueCode > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                          <span style={{ color: theme.textSecondary }}>Kode Unik Mutasi (3 Digit):</span>
                          <strong style={{ color: isDark ? '#fbbf24' : '#d97706' }}>+Rp {desc.uniqueCode.toLocaleString('id-ID')}</strong>
                        </div>
                      )}
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        paddingTop: '0.45rem',
                        marginTop: '0.15rem',
                        borderTop: `1px dashed ${theme.border}`
                      }}>
                        <span style={{ fontWeight: 800, color: theme.textPrimary }}>Total Tagihan Akhir:</span>
                        <strong style={{ fontSize: '1.05rem', fontWeight: 900, color: isDark ? '#34d399' : '#059669' }}>
                          {desc.finalAmount === 0 ? 'GRATIS (Rp 0)' : `Rp ${desc.finalAmount.toLocaleString('id-ID')}`}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. Detail Spesifik Konfigurasi Sistem Pembayaran */}
                <div style={{
                  padding: '1.1rem 1.25rem',
                  borderRadius: '0.95rem',
                  backgroundColor: theme.surface,
                  border: `1.5px solid ${desc.configBadge.border}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.72rem', fontWeight: 800, color: desc.configBadge.color, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        3. Konfigurasi Sistem Pembayaran: {desc.configBadge.label}
                      </span>
                    </div>
                    <span style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                      {desc.configBadge.modeDesc}
                    </span>
                  </div>

                  {/* Dynamic Fields per Payment System Mode */}
                  {desc.configType === 'gateway_aulaa' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {desc.isGatewayUninitialized && (
                        <UninitializedGatewayOrderNotice
                          orderNumber={desc.orderNumber}
                          isDark={isDark}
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
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.75rem', fontSize: '0.78rem' }}>
                        <div style={{ padding: '0.65rem 0.85rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
                          <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Provider &amp; Saluran</span>
                          <strong style={{ color: theme.textPrimary }}>Aulaa.co ({desc.subChannelLabel})</strong>
                        </div>
                        <div style={{ padding: '0.65rem 0.85rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
                          <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>ID Referensi Gateway</span>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
                            <strong style={{ color: isDark ? '#38bdf8' : '#0284c7', fontFamily: 'monospace' }}>
                              {desc.gatewayRef || 'Belum tersedia'}
                            </strong>
                            {desc.gatewayRef && (
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(desc.gatewayRef);
                                  showToast('Referensi Aulaa disalin', 'info');
                                }}
                                style={{ background: 'none', border: 'none', color: theme.textSecondary, cursor: 'pointer', padding: '0.15rem' }}
                              >
                                <Copy size={13} />
                              </button>
                            )}
                          </div>
                        </div>
                        <div style={{ padding: '0.65rem 0.85rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
                          <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Tautan Checkout Aulaa</span>
                          {desc.gatewayLink ? (
                            <a
                              href={desc.gatewayLink}
                              target="_blank"
                              rel="noreferrer"
                              style={{ color: '#10b981', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                            >
                              <span>Buka Halaman Pembayaran</span>
                              <ExternalLink size={12} />
                            </a>
                          ) : (
                            <span style={{ color: theme.textSecondary }}>Tidak ada tautan checkout</span>
                          )}
                        </div>
                      </div>

                      {desc.gatewayRawResponse && (
                        <div style={{
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.65rem',
                          backgroundColor: isDark ? 'rgba(0,0,0,0.35)' : '#f1f5f9',
                          border: `1px solid ${theme.border}`,
                          fontSize: '0.72rem',
                          fontFamily: 'monospace',
                          color: theme.textSecondary,
                          maxHeight: '110px',
                          overflowY: 'auto',
                          wordBreak: 'break-all'
                        }}>
                          <div style={{ fontWeight: 800, color: theme.textPrimary, marginBottom: '0.2rem', fontFamily: 'sans-serif' }}>
                            Log Respons / Callback Gateway Aulaa:
                          </div>
                          {desc.gatewayRawResponse}
                        </div>
                      )}
                    </div>
                  )}

                  {desc.configType === 'manual_qris' && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.75rem', fontSize: '0.78rem' }}>
                      <div style={{ padding: '0.65rem 0.85rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
                        <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Merchant QRIS Tujuan</span>
                        <strong style={{ color: theme.textPrimary }}>{googleSettings.payment_qris_manual_merchant || 'Catavor Official Merchant'}</strong>
                        <div style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.1rem' }}>Nominal Pas (Tanpa Kode Unik 3 Digit)</div>
                      </div>
                      <div style={{ padding: '0.65rem 0.85rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
                        <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Nama Pengirim (E-Wallet / Bank)</span>
                        <strong style={{ color: theme.textPrimary }}>{desc.senderAccountName || desc.customerName || 'Belum diisi'}</strong>
                        {desc.senderPhone && <div style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.1rem' }}>WA Konfirmasi: {formatPhoneNumber(desc.senderPhone)}</div>}
                      </div>
                      <div style={{ padding: '0.65rem 0.85rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
                        <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Catatan Pembayaran Merchant</span>
                        <span style={{ color: theme.textPrimary }}>{desc.notes || 'Tidak ada catatan tambahan'}</span>
                      </div>
                    </div>
                  )}

                  {desc.configType === 'manual_bank' && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.75rem', fontSize: '0.78rem' }}>
                      <div style={{ padding: '0.65rem 0.85rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
                        <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Rekening Tujuan Platform</span>
                        <strong style={{ color: theme.textPrimary }}>
                          {googleSettings.payment_bank_name || 'Bank BCA'} • {googleSettings.payment_bank_account || '8720192831'}
                        </strong>
                        <div style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.1rem' }}>
                          a.n. {googleSettings.payment_bank_holder || 'PT Catavor Digital Nusantara'}
                        </div>
                      </div>
                      <div style={{ padding: '0.65rem 0.85rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
                        <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Nama Rekening Pengirim</span>
                        <strong style={{ color: theme.textPrimary }}>{desc.senderAccountName || desc.customerName || 'Belum diisi'}</strong>
                        <div style={{ fontSize: '0.68rem', color: isDark ? '#fbbf24' : '#d97706', fontWeight: 700, marginTop: '0.1rem' }}>
                          {desc.uniqueCode > 0 ? `Kode Unik Mutasi: +Rp ${desc.uniqueCode}` : 'Tanpa kode unik'}
                        </div>
                      </div>
                      <div style={{ padding: '0.65rem 0.85rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
                        <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Catatan Transfer Merchant</span>
                        <span style={{ color: theme.textPrimary }}>{desc.notes || 'Tidak ada catatan tambahan'}</span>
                      </div>
                    </div>
                  )}

                  {desc.configType === 'coupon_free' && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem', fontSize: '0.78rem' }}>
                      <div style={{ padding: '0.65rem 0.85rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
                        <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Kode Kupon Digunakan</span>
                        <strong style={{ color: isDark ? '#34d399' : '#059669', fontFamily: 'monospace' }}>{desc.couponCode || 'PROMO-FREE-100'}</strong>
                      </div>
                      <div style={{ padding: '0.65rem 0.85rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
                        <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Potongan Diskon</span>
                        <strong style={{ color: '#10b981' }}>100% (Rp {desc.discountAmount.toLocaleString('id-ID')})</strong>
                      </div>
                    </div>
                  )}

                  {/* Lampiran Bukti Pembayaran (untuk Manual QRIS / Bank atau jika ada bukti terlampir) */}
                  {(desc.configType === 'manual_qris' || desc.configType === 'manual_bank' || Boolean(desc.proofUrl)) && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: '0.72rem', fontWeight: 800, color: theme.textSecondary }}>
                          Lampiran Bukti Pembayaran / Struk Transfer:
                        </span>
                        {desc.proofUrl && (
                          <button
                            type="button"
                            onClick={() => openAttachmentLightbox([{ file_url: desc.proofUrl, file_name: `Bukti_Bayar_${desc.orderNumber}.jpg` }])}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: isDark ? '#38bdf8' : '#0284c7',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem'
                            }}
                          >
                            <ZoomIn size={13} />
                            <span>Perbesar Gambar Penuh</span>
                          </button>
                        )}
                      </div>
                      <div style={{
                        width: '100%',
                        minHeight: '180px',
                        maxHeight: '300px',
                        overflow: 'hidden',
                        borderRadius: '0.75rem',
                        backgroundColor: isDark ? 'rgba(0,0,0,0.3)' : '#e2e8f0',
                        border: `1px solid ${theme.border}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        <AuthenticatedProofImage
                          src={desc.proofUrl}
                          alt="Bukti Pembayaran"
                          apiToken={token}
                          fallbackText="Berkas bukti transfer tidak dapat ditampilkan atau tautan terputus"
                          onClick={(resolvedSrc) => {
                            if (resolvedSrc || desc.proofUrl) {
                              openAttachmentLightbox([{ file_url: resolvedSrc || desc.proofUrl, file_name: `Bukti_Bayar_${desc.orderNumber}.jpg` }]);
                            }
                          }}
                          style={{ maxWidth: '100%', maxHeight: '290px', objectFit: 'contain' }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* 4. Jejak Waktu & Audit Verifikasi */}
                <div style={{
                  padding: '0.85rem 1.1rem',
                  borderRadius: '0.85rem',
                  backgroundColor: theme.cardAlt,
                  border: `1px solid ${theme.border}`,
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  gap: '0.65rem 1.25rem',
                  fontSize: '0.75rem',
                  color: theme.textSecondary
                }}>
                  <div>
                    <span style={{ color: theme.textMuted }}>Waktu Pesanan Dibuat: </span>
                    <strong style={{ color: theme.textPrimary }}>
                      {selectedProofOrder.created_at ? new Date(selectedProofOrder.created_at).toLocaleString('id-ID') : '-'}
                    </strong>
                  </div>
                  {selectedProofOrder.paid_at && (
                    <div>
                      <span style={{ color: theme.textMuted }}>Waktu Diverifikasi / Lunas: </span>
                      <strong style={{ color: '#10b981' }}>
                        {new Date(selectedProofOrder.paid_at).toLocaleString('id-ID')}
                      </strong>
                    </div>
                  )}
                  {desc.approvedByName && (
                    <div>
                      <span style={{ color: theme.textMuted }}>Verifikator: </span>
                      <strong style={{ color: theme.textPrimary }}>{desc.approvedByName}</strong>
                    </div>
                  )}
                  {desc.rejectionReason && (
                    <div style={{ width: '100%', color: '#f87171', paddingTop: '0.35rem', borderTop: `1px dashed ${theme.border}` }}>
                      <strong>Alasan Penolakan:</strong> {desc.rejectionReason}
                    </div>
                  )}
                </div>
              </div>

              {/* 5. Modal Footer Action Triggers (Always Present) */}
              <div style={{
                padding: '1rem 1.5rem',
                borderTop: `1px solid ${theme.border}`,
                backgroundColor: theme.surface,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => setSelectedProofOrder(null)}
                    style={{
                      padding: '0.55rem 1rem',
                      borderRadius: '0.6rem',
                      backgroundColor: theme.cardAlt,
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    Tutup
                  </button>

                  {desc.configType === 'gateway_aulaa' && (
                    <button
                      type="button"
                      disabled={syncingOrderId === selectedProofOrder.id}
                      onClick={() => handleSyncOrderWithAulaa(selectedProofOrder.id)}
                      style={{
                        padding: '0.55rem 1rem',
                        borderRadius: '0.6rem',
                        backgroundColor: 'rgba(56, 189, 248, 0.14)',
                        border: '1px solid rgba(56, 189, 248, 0.35)',
                        color: isDark ? '#38bdf8' : '#0284c7',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: syncingOrderId === selectedProofOrder.id ? 'not-allowed' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem'
                      }}
                    >
                      <RefreshCw size={14} className={syncingOrderId === selectedProofOrder.id ? 'animate-spin' : ''} />
                      <span>{syncingOrderId === selectedProofOrder.id ? 'Sinkronisasi...' : 'Sinkronisasi Status Aulaa'}</span>
                    </button>
                  )}
                </div>

                {canManageFinance && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                    {!desc.isPending && (
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => setPendingProofConfirm({ order: selectedProofOrder, desc, targetStatus: 'pending_verification' })}
                        style={{
                          padding: '0.55rem 1rem',
                          borderRadius: '0.6rem',
                          backgroundColor: 'rgba(245, 158, 11, 0.14)',
                          border: '1px solid rgba(245, 158, 11, 0.35)',
                          color: isDark ? '#fbbf24' : '#d97706',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem'
                        }}
                      >
                        <RotateCcw size={14} />
                        <span>Kembalikan ke Pending</span>
                      </button>
                    )}

                    {!desc.isRejected && (
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => {
                          setRejectingOrder(selectedProofOrder);
                          setRejectReasonInput(desc.rejectionReason || '');
                        }}
                        style={{
                          padding: '0.55rem 1.05rem',
                          borderRadius: '0.6rem',
                          backgroundColor: 'rgba(239, 68, 68, 0.15)',
                          border: '1px solid rgba(239, 68, 68, 0.35)',
                          color: '#f87171',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem'
                        }}
                      >
                        <XCircle size={14} />
                        <span>{desc.isActive ? 'Cabut & Tolak Pesanan' : 'Tolak Pesanan'}</span>
                      </button>
                    )}

                    {!desc.isActive && !desc.isGatewayUninitialized && (
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => setPendingProofConfirm({ order: selectedProofOrder, desc, targetStatus: 'active' })}
                        style={{
                          padding: '0.55rem 1.2rem',
                          borderRadius: '0.6rem',
                          backgroundColor: '#10b981',
                          color: '#ffffff',
                          border: 'none',
                          fontSize: '0.78rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          boxShadow: '0 4px 14px rgba(16, 185, 129, 0.3)'
                        }}
                      >
                        <CheckCircle2 size={15} />
                        <span>Terima &amp; Aktifkan Paket</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {rejectingOrder && (() => {
        const rDesc = describeSubscriptionOrder(rejectingOrder);
        return (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: theme.modalOverlay,
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              zIndex: 100000,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1.25rem'
            }}
            onClick={() => {
              setRejectingOrder(null);
              setRejectReasonInput('');
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Tolak bukti pembayaran pesanan"
              onClick={e => e.stopPropagation()}
              style={{
                maxWidth: '480px',
                width: '100%',
                backgroundColor: theme.modalBg,
                borderRadius: '1.15rem',
                border: `1px solid ${theme.borderStrong}`,
                boxShadow: theme.shadow,
                padding: '1.35rem 1.5rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.9rem'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                  <AlertTriangle size={20} color="#ef4444" />
                  <h4 style={{ margin: 0, color: theme.textPrimary, fontSize: '0.95rem', fontWeight: 800 }}>
                    {rDesc.isActive
                      ? `Cabut Paket Aktif & Tolak Pesanan #${rDesc.orderNumber}`
                      : `Tolak / Batalkan Pesanan #${rDesc.orderNumber}`}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRejectingOrder(null);
                    setRejectReasonInput('');
                  }}
                  style={{ background: 'none', border: 'none', color: theme.textMuted, cursor: 'pointer' }}
                >
                  <X size={18} />
                </button>
              </div>

              {rDesc.isActive && (
                <div style={{
                  padding: '0.8rem 0.95rem',
                  borderRadius: '0.75rem',
                  backgroundColor: 'rgba(239, 68, 68, 0.12)',
                  border: '1px solid rgba(239, 68, 68, 0.4)',
                  fontSize: '0.76rem',
                  color: isDark ? '#fecaca' : '#991b1b',
                  lineHeight: 1.5
                }}>
                  <strong style={{ display: 'block', marginBottom: '0.25rem', color: '#ef4444' }}>
                    Peringatan Dampak Pencabutan Paket Pro Aktif:
                  </strong>
                  <ul style={{ margin: 0, paddingLeft: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                    <li>Status paket <strong>{rDesc.planLabel}</strong> pada katalog <strong>{rDesc.storeName}</strong> langsung dicabut dan diturunkan ke paket Starter (Free).</li>
                    <li>Kuota item, kapasitas storage Pro, dan badge Terverifikasi Pro langsung diturunkan mengikuti batas paket Free.</li>
                    <li>Merchant akan menerima email &amp; notifikasi pencabutan paket beserta alasan resmi di bawah.</li>
                  </ul>
                </div>
              )}

              <p style={{ margin: 0, fontSize: '0.78rem', color: theme.textSecondary, lineHeight: 1.5 }}>
                {rDesc.isActive
                  ? <>Anda akan mencabut paket aktif <strong>{rDesc.planLabel}</strong> dari katalog <strong>{rDesc.storeName}</strong> ({rDesc.configBadge.label}). Tuliskan alasan resmi pencabutan secara jelas:</>
                  : <>Anda akan menolak pesanan paket <strong>{rDesc.planLabel}</strong> dari toko <strong>{rDesc.storeName}</strong> ({rDesc.configBadge.label}). Berikan alasan penolakan yang jelas agar merchant dapat menindaklanjuti:</>}
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                {[
                  'Bukti pembayaran tidak terbaca / buram',
                  'Nominal mutasi tidak sesuai tagihan',
                  'Dana belum masuk ke rekening / QRIS platform',
                  'Transaksi duplikat / kedaluwarsa'
                ].map(preset => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRejectReasonInput(preset)}
                    style={{
                      padding: '0.3rem 0.6rem',
                      borderRadius: '999px',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      backgroundColor: rejectReasonInput === preset ? 'rgba(239, 68, 68, 0.16)' : theme.cardAlt,
                      color: rejectReasonInput === preset ? '#f87171' : theme.textSecondary,
                      border: `1px solid ${rejectReasonInput === preset ? 'rgba(239, 68, 68, 0.4)' : theme.border}`,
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
                onChange={(e) => setRejectReasonInput(e.target.value)}
                placeholder="Tulis alasan penolakan verifikasi pembayaran..."
                style={{
                  width: '100%',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '0.65rem',
                  backgroundColor: theme.surface,
                  border: `1px solid ${theme.border}`,
                  color: theme.textPrimary,
                  fontSize: '0.8rem',
                  resize: 'vertical',
                  outline: 'none'
                }}
              />

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.55rem', paddingTop: '0.35rem' }}>
                <button
                  type="button"
                  onClick={() => {
                    setRejectingOrder(null);
                    setRejectReasonInput('');
                  }}
                  style={{
                    padding: '0.55rem 1rem',
                    borderRadius: '0.6rem',
                    backgroundColor: theme.cardAlt,
                    border: `1px solid ${theme.border}`,
                    color: theme.textPrimary,
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => handleUpdateOrderStatus(rejectingOrder.id, 'rejected', rejectReasonInput.trim() || 'Ditolak oleh Admin Keuangan')}
                  style={{
                    padding: '0.55rem 1.15rem',
                    borderRadius: '0.6rem',
                    backgroundColor: '#ef4444',
                    border: 'none',
                    color: '#ffffff',
                    fontSize: '0.78rem',
                    fontWeight: 800,
                    cursor: actionLoading ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem'
                  }}
                >
                  <XCircle size={14} />
                  <span>{rDesc.isActive ? 'Konfirmasi Cabut Paket & Tolak' : 'Konfirmasi Tolak Pesanan'}</span>
                </button>
              </div>
            </div>
          </div>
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
            aria-label="Filter data portal"
            onClick={(e) => e.stopPropagation()}
            style={{
              transform: `translateY(${Math.max(0, filterSheetDragY)}px)`,
              transition: isFilterSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              maxHeight: '78vh',
              display: 'flex',
              flexDirection: 'column',
              padding: '0.65rem 0 0 0',
              backgroundColor: theme.surface,
              borderTop: `1px solid ${theme.borderStrong}`,
              borderTopLeftRadius: '1.6rem',
              borderTopRightRadius: '1.6rem',
              boxShadow: isDark ? '0 -12px 48px rgba(0, 0, 0, 0.6)' : '0 -10px 35px rgba(0, 0, 0, 0.12)',
              color: theme.textPrimary,
              boxSizing: 'border-box',
              width: '100%',
              overflow: 'hidden'
            }}
          >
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
                flexShrink: 0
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
                  <Tag size={18} style={{ color: 'var(--primary, #10b981)', flexShrink: 0 }} />
                ) : (
                  <AlertCircle size={18} style={{ color: 'var(--primary, #10b981)', flexShrink: 0 }} />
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
                  <Search size={14} style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)', color: isDark ? '#94a3b8' : '#64748b', pointerEvents: 'none' }} />
                  <input
                    type="text"
                    className={`filter-search-input ${isDark ? 'dark-input' : 'light-input'}`}
                    placeholder="Cari kategori tiket..."
                    value={filterSearchQuery}
                    onChange={(e) => setFilterSearchQuery(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.6rem 2rem 0.6rem 2.25rem',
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
                      aria-label="Hapus pencarian filter"
                      onClick={() => setFilterSearchQuery('')}
                      style={{ position: 'absolute', right: '0.65rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: isDark ? '#94a3b8' : '#64748b', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0.15rem' }}
                    >
                      <X size={14} />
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
                      padding: '0.8rem 0.95rem',
                      borderRadius: '0.75rem',
                      backgroundColor: ticketCategoryFilter === 'all'
                        ? (isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.1)')
                        : theme.cardAlt,
                      border: ticketCategoryFilter === 'all'
                        ? '1.5px solid var(--primary, #10b981)'
                        : `1px solid ${theme.border}`,
                      color: ticketCategoryFilter === 'all' ? 'var(--primary, #10b981)' : theme.textPrimary,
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
                      <span style={{ fontSize: '0.86rem', fontWeight: ticketCategoryFilter === 'all' ? 800 : 600, color: ticketCategoryFilter === 'all' ? 'var(--primary, #10b981)' : theme.textPrimary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        Semua Kategori
                      </span>
                      <span style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '0.12rem 0.45rem',
                        borderRadius: '999px',
                        backgroundColor: ticketCategoryFilter === 'all' ? (isDark ? 'rgba(0,0,0,0.3)' : 'rgba(16, 185, 129, 0.15)') : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'),
                        color: ticketCategoryFilter === 'all' ? 'var(--primary, #10b981)' : theme.textSecondary,
                        flexShrink: 0
                      }}>
                        {tickets.length} tiket
                      </span>
                    </div>
                    <div style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '50%',
                      border: ticketCategoryFilter === 'all' ? '1.5px solid var(--primary, #10b981)' : `1.5px solid ${theme.borderStrong}`,
                      backgroundColor: ticketCategoryFilter === 'all' ? 'var(--primary, #10b981)' : 'transparent',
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
                    .filter(cat => !filterSearchQuery.trim() || cat.label.toLowerCase().includes(filterSearchQuery.toLowerCase()))
                    .map((cat) => {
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
                            padding: '0.8rem 0.95rem',
                            borderRadius: '0.75rem',
                            backgroundColor: isSelected
                              ? (isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.1)')
                              : theme.cardAlt,
                            border: isSelected
                              ? '1.5px solid var(--primary, #10b981)'
                              : `1px solid ${theme.border}`,
                            color: isSelected ? 'var(--primary, #10b981)' : theme.textPrimary,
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
                            <span style={{ fontSize: '0.86rem', fontWeight: isSelected ? 800 : 600, color: isSelected ? 'var(--primary, #10b981)' : theme.textPrimary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {cat.label}
                            </span>
                            <span style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              padding: '0.12rem 0.45rem',
                              borderRadius: '999px',
                              backgroundColor: isSelected ? (isDark ? 'rgba(0,0,0,0.3)' : 'rgba(16, 185, 129, 0.15)') : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'),
                              color: isSelected ? 'var(--primary, #10b981)' : theme.textSecondary,
                              flexShrink: 0
                            }}>
                              {cat.count} tiket
                            </span>
                          </div>
                          <div style={{
                            width: '22px',
                            height: '22px',
                            borderRadius: '50%',
                            border: isSelected ? '1.5px solid var(--primary, #10b981)' : `1.5px solid ${theme.borderStrong}`,
                            backgroundColor: isSelected ? 'var(--primary, #10b981)' : 'transparent',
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
                      padding: '0.8rem 0.95rem',
                      borderRadius: '0.75rem',
                      backgroundColor: ticketPriorityFilter === 'all'
                        ? (isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.1)')
                        : theme.cardAlt,
                      border: ticketPriorityFilter === 'all'
                        ? '1.5px solid var(--primary, #10b981)'
                        : `1px solid ${theme.border}`,
                      color: ticketPriorityFilter === 'all' ? 'var(--primary, #10b981)' : theme.textPrimary,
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
                      <span style={{ fontSize: '0.86rem', fontWeight: ticketPriorityFilter === 'all' ? 800 : 600, color: ticketPriorityFilter === 'all' ? 'var(--primary, #10b981)' : theme.textPrimary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        Semua Tingkat Prioritas
                      </span>
                      <span style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '0.12rem 0.45rem',
                        borderRadius: '999px',
                        backgroundColor: ticketPriorityFilter === 'all' ? (isDark ? 'rgba(0,0,0,0.3)' : 'rgba(16, 185, 129, 0.15)') : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'),
                        color: ticketPriorityFilter === 'all' ? 'var(--primary, #10b981)' : theme.textSecondary,
                        flexShrink: 0
                      }}>
                        {tickets.length} tiket
                      </span>
                    </div>
                    <div style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '50%',
                      border: ticketPriorityFilter === 'all' ? '1.5px solid var(--primary, #10b981)' : `1.5px solid ${theme.borderStrong}`,
                      backgroundColor: ticketPriorityFilter === 'all' ? 'var(--primary, #10b981)' : 'transparent',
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
                  {availablePriorities.map((prio) => {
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
                          padding: '0.8rem 0.95rem',
                          borderRadius: '0.75rem',
                          backgroundColor: isSelected
                            ? (isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.1)')
                            : theme.cardAlt,
                          border: isSelected
                            ? '1.5px solid var(--primary, #10b981)'
                            : `1px solid ${theme.border}`,
                          color: isSelected ? 'var(--primary, #10b981)' : theme.textPrimary,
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
                          <span style={{ fontSize: '0.86rem', fontWeight: isSelected ? 800 : 600, color: isSelected ? 'var(--primary, #10b981)' : theme.textPrimary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {prio.label}
                          </span>
                          <span style={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            padding: '0.12rem 0.45rem',
                            borderRadius: '999px',
                            backgroundColor: isSelected ? (isDark ? 'rgba(0,0,0,0.3)' : 'rgba(16, 185, 129, 0.15)') : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'),
                            color: isSelected ? 'var(--primary, #10b981)' : theme.textSecondary,
                            flexShrink: 0
                          }}>
                            {prio.count} tiket
                          </span>
                        </div>
                        <div style={{
                          width: '22px',
                          height: '22px',
                          borderRadius: '50%',
                          border: isSelected ? '1.5px solid var(--primary, #10b981)' : `1.5px solid ${theme.borderStrong}`,
                          backgroundColor: isSelected ? 'var(--primary, #10b981)' : 'transparent',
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
              padding: '0.75rem 1.25rem max(1.15rem, env(safe-area-inset-bottom))',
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
                  padding: '0.75rem',
                  fontSize: '0.84rem',
                  fontWeight: 800,
                  borderRadius: '0.75rem',
                  backgroundColor: 'var(--primary, #10b981)',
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
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
            animation: 'fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
          onClick={() => {
            setShowFooterStatusMenu(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Ubah status tiket bantuan"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxHeight: '85vh',
              maxWidth: '520px',
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: theme.surface,
              borderRadius: '1.25rem',
              border: `1px solid ${theme.borderStrong}`,
              boxShadow: isDark ? '0 16px 48px rgba(0, 0, 0, 0.6)' : '0 12px 35px rgba(0, 0, 0, 0.12)',
              color: theme.textPrimary,
              boxSizing: 'border-box',
              width: '100%',
              overflow: 'hidden'
            }}
          >
            {/* Header */}
            <div
              style={{
                padding: '1.15rem 1.35rem 0.95rem',
                borderBottom: `1px solid ${theme.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexShrink: 0
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <Activity size={18} style={{ color: isDark ? '#38bdf8' : '#0284c7' }} />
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
              <button
                type="button"
                aria-label="Tutup menu ubah status tiket"
                onClick={() => setShowFooterStatusMenu(false)}
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '0.5rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.cardAlt,
                  color: theme.textSecondary,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Scrollable Body: Standard Selection List */}
            <div style={{ padding: '1rem 1.15rem 1.75rem', display: 'flex', flexDirection: 'column', gap: '0.65rem', overflowY: 'auto' }}>
              {[
                { id: 'open', label: 'Open (Baru)', desc: 'Tiket baru masuk dari merchant, menunggu respons pertama tim CS.', color: '#06b6d4' },
                { id: 'waiting_agent', label: 'Butuh Respon CS', desc: 'Merchant telah membalas, menunggu tanggapan staf CS.', color: isDark ? '#38bdf8' : '#0284c7' },
                { id: 'in_progress', label: 'Proses (In Progress)', desc: 'Sedang dalam penanganan / investigasi aktif oleh staf CS.', color: isDark ? '#fbbf24' : '#d97706' },
                { id: 'waiting_user', label: 'Tunggu User (Pending)', desc: 'CS telah membalas, menunggu tanggapan merchant (Otomatis saat membalas).', color: isDark ? '#c084fc' : '#9333ea' },
                { id: 'resolved', label: 'Selesai (Resolved)', desc: 'Kendala tuntas diselesaikan. Tiket masuk masa sanggah 7 hari sebelum ditutup.', color: isDark ? '#34d399' : '#059669' },
                { id: 'closed', label: 'Tutup (Closed)', desc: 'Tiket ditutup permanen dan diarsipkan secara Read-Only.', color: '#94a3b8' }
              ].map(st => {
                const isSelected = selectedTicket.status === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    disabled={isSelected}
                    aria-disabled={isSelected}
                    onClick={async () => {
                      if (isSelected) return;
                      setShowFooterStatusMenu(false);
                      setStatusSheetDragY(0);
                      await handleUpdateTicketStatus(selectedTicket.id, st.id);
                    }}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.85rem 1rem',
                      borderRadius: '0.95rem',
                      backgroundColor: isSelected 
                        ? (isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(2, 132, 199, 0.07)')
                        : (isDark ? 'rgba(255, 255, 255, 0.03)' : '#f8fafc'),
                      border: isSelected 
                        ? `1.5px solid ${isDark ? '#38bdf8' : '#0284c7'}`
                        : `1px solid ${theme.border}`,
                      cursor: isSelected ? 'not-allowed' : 'pointer',
                      opacity: isSelected ? 0.78 : 1,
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
                          color: isSelected ? (isDark ? '#38bdf8' : '#0284c7') : theme.textPrimary,
                          marginBottom: '0.15rem',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.45rem'
                        }}>
                          <span>{st.label}</span>
                          {isSelected && (
                            <span style={{
                              fontSize: '0.64rem',
                              fontWeight: 800,
                              padding: '0.1rem 0.45rem',
                              borderRadius: '999px',
                              backgroundColor: isDark ? 'rgba(56, 189, 248, 0.2)' : 'rgba(2, 132, 199, 0.12)',
                              color: isDark ? '#38bdf8' : '#0284c7'
                            }}>
                              Status Saat Ini
                            </span>
                          )}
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
                      border: isSelected ? `2px solid ${isDark ? '#38bdf8' : '#0284c7'}` : `2px solid ${theme.borderStrong}`,
                      backgroundColor: isSelected ? (isDark ? '#38bdf8' : '#0284c7') : 'transparent',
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
            aria-label="Pilih templat balasan cepat"
            onClick={(e) => e.stopPropagation()}
            style={{
              transform: `translateY(${Math.max(0, templateSheetDragY)}px)`,
              transition: isTemplateSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              maxHeight: '82vh',
              display: 'flex',
              flexDirection: 'column',
              padding: '0.65rem 0 0 0',
              backgroundColor: theme.surface,
              borderTop: `1px solid ${theme.borderStrong}`,
              borderTopLeftRadius: '1.6rem',
              borderTopRightRadius: '1.6rem',
              boxShadow: isDark ? '0 -12px 48px rgba(0, 0, 0, 0.6)' : '0 -10px 35px rgba(0, 0, 0, 0.12)',
              color: theme.textPrimary,
              boxSizing: 'border-box',
              width: '100%',
              overflow: 'hidden'
            }}
          >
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
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.42rem 0.85rem',
                  borderRadius: '999px',
                  backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(2, 132, 199, 0.08)',
                  color: isDark ? '#38bdf8' : '#0284c7',
                  border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.28)' : 'rgba(2, 132, 199, 0.22)'}`,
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
                <Search size={14} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: isDark ? '#94a3b8' : '#64748b', pointerEvents: 'none' }} />
                <input
                  type="text"
                  className={`filter-search-input ${isDark ? 'dark-input' : 'light-input'}`}
                  placeholder="Cari judul, shortcut (/salam), atau isi..."
                  value={templateSearchQuery}
                  onChange={(e) => setTemplateSearchQuery(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.55rem 2rem 0.55rem 2.3rem',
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
                    aria-label="Hapus pencarian templat"
                    onClick={() => setTemplateSearchQuery('')}
                    style={{ position: 'absolute', right: '0.65rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: isDark ? '#94a3b8' : '#64748b', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0.15rem' }}
                  >
                    <X size={14} />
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
                    padding: '0.3rem 0.7rem',
                    borderRadius: '999px',
                    fontSize: '0.72rem',
                    fontWeight: templateCategoryFilter === cat.id ? 800 : 600,
                    backgroundColor: templateCategoryFilter === cat.id
                      ? (isDark ? '#38bdf8' : '#0284c7')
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
              padding: '0.5rem 1.25rem 1.5rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
              boxSizing: 'border-box'
            }}>
              {loadingTemplates ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.8rem' }}>
                  <RefreshCw size={18} className="animate-spin" style={{ margin: '0 auto 0.4rem', display: 'block', color: '#0284c7' }} />
                  Memuat template balasan...
                </div>
              ) : cannedTemplates.filter(t => {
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
                  .filter(t => {
                    if (t.is_active === false) return false;
                    if (templateCategoryFilter !== 'all' && t.category !== templateCategoryFilter) return false;
                    if (templateSearchQuery.trim()) {
                      const q = templateSearchQuery.toLowerCase();
                      return t.title?.toLowerCase().includes(q) || t.shortcut?.toLowerCase().includes(q) || t.content?.toLowerCase().includes(q);
                    }
                    return true;
                  })
                  .map(tmpl => (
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
                              backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(2, 132, 199, 0.1)',
                              color: isDark ? '#38bdf8' : '#0284c7'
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
      )}

      {showTemplateFormModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 14000,
            backgroundColor: isDark ? 'rgba(0, 0, 0, 0.75)' : 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
            animation: 'fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
          onClick={() => setShowTemplateFormModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Form templat balasan cepat"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '560px',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: theme.surface,
              borderRadius: '1.25rem',
              border: `1px solid ${theme.borderStrong}`,
              boxShadow: isDark ? '0 20px 60px rgba(0, 0, 0, 0.6)' : '0 15px 45px rgba(0, 0, 0, 0.15)',
              color: theme.textPrimary,
              boxSizing: 'border-box',
              overflow: 'hidden'
            }}
          >
            {/* Header with Title and Close X */}
            <div
              style={{
                padding: '1.15rem 1.35rem',
                borderBottom: `1px solid ${theme.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: theme.cardAlt
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '0.75rem',
                  backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(2, 132, 199, 0.1)',
                  color: isDark ? '#38bdf8' : '#0284c7',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <Zap size={18} />
                </div>
                <div>
                  <h3 style={{
                    fontSize: '1rem',
                    fontWeight: 800,
                    color: theme.textPrimary,
                    margin: 0
                  }}>
                    {editingTemplate ? 'Edit Template Balasan' : 'Tambah Template Balasan'}
                  </h3>
                  <span style={{ fontSize: '0.72rem', color: theme.textMuted }}>
                    Konfigurasi pesan standar balasan cepat CS
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowTemplateFormModal(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: theme.textMuted,
                  cursor: 'pointer',
                  padding: '0.35rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '0.45rem'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveTemplate} style={{ padding: '1.25rem 1.35rem', display: 'flex', flexDirection: 'column', gap: '0.85rem', overflowY: 'auto' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                  <label style={{ fontSize: '0.74rem', fontWeight: 800, color: theme.textSecondary }}>
                    Judul Template <span style={{ color: '#ef4444' }}>*</span>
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
                    <span style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: isDark ? '#38bdf8' : '#0284c7', fontWeight: 800, fontSize: '0.82rem' }}>
                      /
                    </span>
                    <input
                      type="text"
                      value={templateForm.shortcut}
                      onChange={e => setTemplateForm({ ...templateForm, shortcut: e.target.value.replace(/^\//, '').toLowerCase() })}
                      placeholder="salam"
                      style={{
                        width: '100%',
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
                  <DesktopCustomSelect
                    value={templateForm.category}
                    onChange={(val) => setTemplateForm({ ...templateForm, category: val })}
                    options={[
                      { value: 'general', label: 'Umum & Greeting' },
                      { value: 'billing', label: 'Keuangan & Billing' },
                      { value: 'technical', label: 'Kendala Teknis' },
                      { value: 'closing', label: 'Penutupan Tiket' },
                      { value: 'account', label: 'Akun & Keamanan' },
                    ]}
                    placeholder="Pilih Kategori..."
                    style={{ width: '100%' }}
                    triggerStyle={{
                      backgroundColor: theme.cardAlt,
                      borderColor: theme.border,
                      height: '40px'
                    }}
                  />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                  <label style={{ fontSize: '0.74rem', fontWeight: 800, color: theme.textSecondary }}>
                    Isi Template Pesan <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <span style={{ fontSize: '0.65rem', color: theme.textMuted }}>
                    Klik tag di bawah untuk sisipkan
                  </span>
                </div>

                {/* Variable Tag Inserters */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginBottom: '0.45rem' }}>
                  {[
                    { tag: '{{merchant_name}}', label: 'Pengelola' },
                    { tag: '{{store_name}}', label: 'Merchant' },
                    { tag: '{{ticket_number}}', label: 'No Tiket' },
                    { tag: '{{agent_name}}', label: 'Staf CS' }
                  ].map(v => (
                    <button
                      key={v.tag}
                      type="button"
                      onClick={() => setTemplateForm(prev => ({ ...prev, content: prev.content + v.tag }))}
                      style={{
                        padding: '0.2rem 0.45rem',
                        borderRadius: '0.35rem',
                        fontSize: '0.65rem',
                        fontWeight: 700,
                        backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(2, 132, 199, 0.08)',
                        border: `1px dashed ${isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(2, 132, 199, 0.35)'}`,
                        color: isDark ? '#38bdf8' : '#0284c7',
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
                  backgroundColor: isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(2, 132, 199, 0.05)',
                  border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.25)' : 'rgba(2, 132, 199, 0.2)'}`
                }}>
                  <span style={{ fontSize: '0.68rem', fontWeight: 800, color: isDark ? '#38bdf8' : '#0284c7', display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.2rem' }}>
                    <Eye size={12} />
                    <span>Pratinjau Teks (Variabel Terisi):</span>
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

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '0.65rem', borderTop: `1px solid ${theme.border}` }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.76rem', color: theme.textPrimary, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={templateForm.is_active}
                    onChange={e => setTemplateForm({ ...templateForm, is_active: e.target.checked })}
                  />
                  <span>Template Aktif</span>
                </label>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={() => setShowTemplateFormModal(false)}
                    style={{
                      padding: '0.45rem 0.85rem',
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
                      padding: '0.45rem 1.15rem',
                      borderRadius: '0.55rem',
                      backgroundColor: isDark ? '#38bdf8' : '#0284c7',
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
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem'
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
            aria-label="Konfirmasi tindakan moderasi"
            style={{
              width: '100%',
              maxWidth: '540px',
              borderRadius: '1.25rem',
              backgroundColor: isDark ? '#0f172a' : '#ffffff',
              border: '1px solid rgba(239, 68, 68, 0.45)',
              boxShadow: '0 25px 65px rgba(239, 68, 68, 0.22), 0 0 0 1px rgba(239, 68, 68, 0.15)',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            {/* Modal Header Bar (Professional & Elegant Enterprise Grade) */}
            <div style={{
              padding: '1.15rem 1.5rem',
              background: isDark 
                ? 'linear-gradient(180deg, rgba(30, 41, 59, 0.7) 0%, rgba(15, 23, 42, 0.95) 100%)' 
                : 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)',
              borderBottom: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(226, 232, 240, 0.9)'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              flexShrink: 0
            }}>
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
                  color: '#ef4444',
                  boxShadow: isDark 
                    ? '0 4px 14px rgba(239, 68, 68, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.1)' 
                    : '0 4px 12px rgba(239, 68, 68, 0.15)',
                  flexShrink: 0
                }}>
                  <ShieldAlert size={22} style={{ filter: 'drop-shadow(0 2px 4px rgba(239, 68, 68, 0.3))' }} />
                </div>
              {(() => {
                const isItemConfirm = (bannedConfirmModalReport?.target_type === 'item') || (moderationModalReport?.target_type === 'item') || (moderationAction === 'item_banned');
                const isAccountBanConfirm = !isItemConfirm && moderationAction === 'account_banned';
                return (
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.15rem' }}>
                      <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: theme.textPrimary, letterSpacing: '-0.02em', lineHeight: 1.25 }}>
                        {isItemConfirm
                          ? 'Konfirmasi Banned Item'
                          : isAccountBanConfirm
                            ? 'Konfirmasi Banned Permanen Akun & Seluruh Katalog'
                            : 'Konfirmasi Banned Permanen Katalog'}
                      </h3>
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '0.12rem 0.5rem',
                        borderRadius: '999px',
                        backgroundColor: isDark ? 'rgba(239, 68, 68, 0.22)' : 'rgba(239, 68, 68, 0.12)',
                        border: `1px solid ${isDark ? 'rgba(239, 68, 68, 0.4)' : 'rgba(239, 68, 68, 0.25)'}`,
                        color: '#ef4444',
                        fontSize: '0.65rem',
                        fontWeight: 800,
                        letterSpacing: '0.02em',
                        textTransform: 'uppercase',
                        whiteSpace: 'nowrap'
                      }}>
                        <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: '#ef4444' }} />
                        Permanen
                      </span>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.74rem', color: theme.textSecondary, fontWeight: 500, lineHeight: 1.3 }}>
                      {isItemConfirm
                        ? 'Penghapusan seketika & brankas forensik 90 hari (tanpa banding)'
                        : isAccountBanConfirm
                          ? 'Memblokir akun pemilik beserta seluruh katalog yang dimilikinya secara permanen'
                          : 'Katalog & slug diblokir permanen serta pemilik diblokir membuat katalog baru'}
                    </p>
                  </div>
                );
              })()}
              </div>
            </div>

            {/* Modal Content Body */}
            {(() => {
              const isItemConfirm = (bannedConfirmModalReport?.target_type === 'item') || (moderationModalReport?.target_type === 'item') || (moderationAction === 'item_banned');
              const itemName = bannedConfirmModalReport?.item_name || bannedConfirmModalReport?.target_title || moderationModalReport?.item_name || moderationModalReport?.target_title;
              const storeTitle = bannedConfirmModalReport?.store_title || moderationModalReport?.store_title || 'Merchant Katalog';
              const storeSlug = bannedConfirmModalReport?.store_slug || moderationModalReport?.store_slug;

              return (
                <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
                  {/* Target Metadata Card */}
                  <div style={{
                    padding: '0.9rem 1.1rem',
                    borderRadius: '0.85rem',
                    backgroundColor: isDark ? 'rgba(30, 41, 59, 0.6)' : 'rgba(254, 242, 242, 0.65)',
                    border: `1px solid ${isDark ? 'rgba(239, 68, 68, 0.25)' : 'rgba(239, 68, 68, 0.22)'}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.55rem'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.72rem', color: theme.textMuted, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        {isItemConfirm ? 'Profil Item Terlapor' : 'Profil Katalog Terlapor'}
                      </span>
                      <span style={{ fontSize: '0.72rem', padding: '0.15rem 0.5rem', borderRadius: '0.4rem', backgroundColor: 'rgba(239, 68, 68, 0.12)', color: '#ef4444', fontWeight: 800, fontFamily: 'monospace' }}>
                        #{bannedConfirmModalReport?.report_number || moderationModalReport?.report_number || '-'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.7rem' }}>
                      <div style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: '0.65rem',
                        backgroundColor: 'rgba(239, 68, 68, 0.12)',
                        border: '1px solid rgba(239, 68, 68, 0.25)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#ef4444',
                        flexShrink: 0,
                        marginTop: '2px'
                      }}>
                        {isItemConfirm ? <Package size={18} /> : <Store size={18} />}
                      </div>
                      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                        <div style={{ fontSize: '0.98rem', fontWeight: 800, color: theme.textPrimary, lineHeight: 1.35, wordBreak: 'break-word', overflowWrap: 'break-word', letterSpacing: '-0.01em' }}>
                          {isItemConfirm ? (itemName || ('Item ID: ' + (bannedConfirmModalReport?.target_id || moderationModalReport?.target_id || '-'))) : storeTitle}
                        </div>
                        {isItemConfirm ? (
                          <div style={{ fontSize: '0.76rem', color: theme.textSecondary, lineHeight: 1.3 }}>
                            Dari Merchant: <strong>{storeTitle}</strong> {storeSlug && <span style={{ fontFamily: 'monospace' }}>({storeSlug})</span>}
                          </div>
                        ) : storeSlug && (
                          <div style={{ fontSize: '0.76rem', color: theme.textSecondary, fontFamily: 'monospace', wordBreak: 'break-all', lineHeight: 1.3 }}>
                            catavor.com/{storeSlug}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Warning List */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 800, color: theme.textPrimary }}>
                      Dampak langsung dari eksekusi sanksi banned ini:
                    </span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                      {isItemConfirm ? (
                        <>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', fontSize: '0.78rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                            <Trash2 size={15} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
                            <span><strong>Soft-Delete &amp; Lenyap dari Inventaris Merchant:</strong> Item langsung dinonaktifkan dan dihapus dari etalase publik serta dashboard inventaris merchant (tidak akan tampil di tab Semua, Aktif, maupun Diarsipkan).</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', fontSize: '0.78rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                            <CheckCircle2 size={15} style={{ color: '#10b981', flexShrink: 0, marginTop: '2px' }} />
                            <span><strong>Pemulihan Kuota &amp; Storage Seketika:</strong> Kuota item merchant langsung kembali tersedia dan beban kapasitas storage dibebaskan (0 byte terhitung untuk merchant) sehingga merchant tidak dirugikan kuotanya.</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', fontSize: '0.78rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                            <Database size={15} style={{ color: '#38bdf8', flexShrink: 0, marginTop: '2px' }} />
                            <span><strong>Vault Forensik Kepatuhan 90 Hari (UU ITE &amp; PP 71/2019):</strong> Berkas bukti digital dan media fisik item diamankan di brankas forensik selama 90 hari sebelum pemusnahan permanen (hard-purge).</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', fontSize: '0.78rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                            <Lock size={15} style={{ color: '#f59e0b', flexShrink: 0, marginTop: '2px' }} />
                            <span><strong>Keputusan Final Tanpa Banding:</strong> Pemilik merchant menerima notifikasi penetapan sanksi fatal tanpa hak pengajuan banding (<em>No Right to Appeal</em>).</span>
                          </div>
                        </>
                      ) : (
                        <>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', fontSize: '0.78rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                            <Trash2 size={15} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
                            <span>
                              {moderationAction === 'account_banned'
                                ? <><strong>Pemblokiran Akun &amp; Seluruh Katalog:</strong> Akun pemilik diblokir permanen dan seluruh katalog miliknya dinonaktifkan permanen dari platform.</>
                                : <><strong>Penonaktifan Permanen Katalog Ini:</strong> Etalase publik katalog ini dinonaktifkan permanen dan pemilik diblokir membuat katalog baru di akun ini.</>}
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', fontSize: '0.78rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                            <Lock size={15} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
                            <span><strong>Penguncian Slug Permanen:</strong> Slug <code>{storeSlug}</code> didaftarkan ke tabel <em>blacklisted_slugs</em> dan tidak dapat didaftarkan ulang.</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', fontSize: '0.78rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                            <Globe size={15} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
                            <span><strong>Tampilan Publik Netral:</strong> Pengunjung yang membuka alamat URL ini akan melihat halaman bahwa katalog tidak lagi tersedia (tanpa membocorkan alasan sanksi).</span>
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
                      gap: '0.65rem',
                      padding: '0.75rem 0.95rem',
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
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: theme.textPrimary, lineHeight: 1.45 }}>
                      {isItemConfirm 
                        ? 'Saya telah memeriksa bukti investigasi dan mengonfirmasi tindakan Banned Permanen pada item ini.'
                        : 'Saya telah memeriksa bukti investigasi dan mengonfirmasi tindakan Banned Permanen katalog ini.'}
                    </span>
                  </label>

              {/* Modal Buttons */}
              <div style={{ display: 'flex', gap: '0.75rem', paddingTop: '0.35rem' }}>
                <button
                  type="button"
                  disabled={isSubmittingModeration}
                  onClick={handleDismissBannedConfirmModal}
                  style={{
                    flex: 1,
                    padding: '0.8rem 1.15rem',
                    borderRadius: '0.75rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: 'transparent',
                    color: theme.textSecondary,
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: isSubmittingModeration ? 'not-allowed' : 'pointer'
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
                        {
                          officialReason: String(moderationOfficialReason || '').trim(),
                          internalNotes: String(moderationNotes || '').trim(),
                          suspendDurationDays: moderationAction === 'catalog_suspended' ? moderationSuspendDays : undefined,
                        }
                      );
                    }
                  }}
                  style={{
                    flex: 1.2,
                    padding: '0.8rem 1.15rem',
                    borderRadius: '0.75rem',
                    border: 'none',
                    backgroundColor: bannedConfirmAcknowledged ? '#ef4444' : (isDark ? '#334155' : '#cbd5e1'),
                    color: bannedConfirmAcknowledged ? '#ffffff' : (isDark ? '#94a3b8' : '#64748b'),
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    cursor: (!bannedConfirmAcknowledged || isSubmittingModeration) ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.45rem',
                    whiteSpace: 'nowrap',
                    boxShadow: bannedConfirmAcknowledged ? '0 4px 18px rgba(239, 68, 68, 0.4)' : 'none',
                    transition: 'all 0.18s ease'
                  }}
                >
                  {isSubmittingModeration ? (
                    <RefreshCw size={15} className="animate-spin" />
                  ) : (
                    <ShieldAlert size={15} />
                  )}
                  <span>
                    {isItemConfirm
                      ? 'Ya, Banned & Hapus Item'
                      : moderationAction === 'account_banned'
                        ? 'Ya, Banned Akun & Seluruh Katalog'
                        : 'Ya, Banned Katalog'}
                  </span>
                </button>
              </div>
            </div>
              );
            })()}
          </div>
        </div>
      )}

      {showCouponModal && (
        <div
          onClick={() => setShowCouponModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem'
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Kelola kupon platform"
            onClick={(e) => e.stopPropagation()}
            style={{
            width: '100%',
            maxWidth: '520px',
            maxHeight: 'min(90dvh, 760px)',
            backgroundColor: theme.surface,
            borderRadius: '1.25rem',
            border: `1px solid ${theme.border}`,
            boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.3)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
          }}>
            {/* Modal Header */}
            <div style={{
              padding: '1.1rem 1.5rem',
              borderBottom: `1px solid ${theme.border}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: theme.cardAlt,
              flexShrink: 0
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '0.65rem',
                  backgroundColor: 'rgba(2, 132, 199, 0.12)',
                  color: '#0284c7',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <Tag size={18} />
                </div>
                <div>
                  <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: theme.textPrimary }}>
                    {editingCoupon ? `Edit Kupon "${editingCoupon.code}"` : 'Tambah Kupon Baru'}
                  </h4>
                  <span style={{ fontSize: '0.74rem', color: theme.textSecondary }}>
                    Atur parameter diskon dan kuota kupon platform
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCouponModal(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: theme.textSecondary,
                  cursor: 'pointer',
                  padding: '0.35rem',
                  borderRadius: '0.4rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body Form */}
            <form onSubmit={handleSaveCoupon} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1, overflow: 'hidden' }}>
              <div style={{ padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', overflowY: 'auto', minHeight: 0, flex: 1, overscrollBehavior: 'contain' }}>
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.35rem' }}>
                  Kode Kupon <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  {...buildCouponInputProps(
                    (val) => setCouponForm((prev) => ({ ...prev, code: val })),
                    { stripInvalidChars: true },
                  )}
                  required
                  disabled={!!editingCoupon}
                  value={couponForm.code}
                  placeholder="Contoh: PROMO100, GRATISPRO"
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '0.55rem',
                    backgroundColor: editingCoupon ? theme.cardAlt : theme.surface,
                    border: `1px solid ${theme.border}`,
                    color: theme.textPrimary,
                    fontSize: '0.85rem',
                    fontFamily: 'monospace',
                    fontWeight: 800,
                    textTransform: 'uppercase'
                  }}
                />
                <span style={{ fontSize: '0.7rem', color: theme.textSecondary, marginTop: '0.2rem', display: 'block' }}>
                  Gunakan huruf kapital, angka, garis bawah, atau strip (misal: CATAVOR50).
                </span>
              </div>

              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.35rem' }}>
                  Label / Deskripsi Kupon <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  type="text"
                  required
                  value={couponForm.label}
                  onChange={(e) => setCouponForm(prev => ({ ...prev, label: e.target.value }))}
                  placeholder="Contoh: Diskon Pendaftaran Rp 50.000 Spesial UMKM"
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '0.55rem',
                    backgroundColor: theme.surface,
                    border: `1px solid ${theme.border}`,
                    color: theme.textPrimary,
                    fontSize: '0.82rem'
                  }}
                />
              </div>

              {/* Tipe Diskon */}
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.45rem' }}>
                  Tipe Manfaat Kupon:
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                  <div
                    onClick={() => setCouponForm(prev => ({ ...prev, type: 'discount' }))}
                    style={{
                      padding: '0.75rem',
                      borderRadius: '0.65rem',
                      backgroundColor: couponForm.type === 'discount' ? 'rgba(2, 132, 199, 0.1)' : theme.cardAlt,
                      border: `2px solid ${couponForm.type === 'discount' ? '#0284c7' : theme.border}`,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem'
                    }}
                  >
                    <DollarSign size={16} color={couponForm.type === 'discount' ? '#0284c7' : theme.textSecondary} />
                    <div>
                      <div style={{ fontSize: '0.8rem', fontWeight: 800, color: theme.textPrimary }}>Potongan Nominal</div>
                      <div style={{ fontSize: '0.68rem', color: theme.textSecondary }}>Diskon tetap Rp</div>
                    </div>
                  </div>

                  <div
                    onClick={() => setCouponForm(prev => ({ ...prev, type: 'free' }))}
                    style={{
                      padding: '0.75rem',
                      borderRadius: '0.65rem',
                      backgroundColor: couponForm.type === 'free' ? 'rgba(16, 185, 129, 0.1)' : theme.cardAlt,
                      border: `2px solid ${couponForm.type === 'free' ? '#10b981' : theme.border}`,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem'
                    }}
                  >
                    <Sparkles size={16} color={couponForm.type === 'free' ? '#10b981' : theme.textSecondary} />
                    <div>
                      <div style={{ fontSize: '0.8rem', fontWeight: 800, color: theme.textPrimary }}>Gratis 100%</div>
                      <div style={{ fontSize: '0.68rem', color: theme.textSecondary }}>Bebas biaya paket</div>
                    </div>
                  </div>
                </div>
              </div>

              {couponForm.type === 'discount' && (
                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.35rem' }}>
                    Nominal Diskon (Rupiah) <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <span style={{ position: 'absolute', left: '0.85rem', fontSize: '0.82rem', fontWeight: 800, color: theme.textSecondary }}>
                      Rp
                    </span>
                    <input
                      type="number"
                      min={1000}
                      step={1000}
                      required
                      value={couponForm.discount || ''}
                      onChange={(e) => setCouponForm(prev => ({ ...prev, discount: Number(e.target.value) }))}
                      placeholder="50000"
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.85rem 0.65rem 2.5rem',
                        borderRadius: '0.55rem',
                        backgroundColor: theme.surface,
                        border: `1px solid ${theme.border}`,
                        color: theme.textPrimary,
                        fontSize: '0.82rem',
                        fontWeight: 700
                      }}
                    />
                  </div>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.35rem' }}>
                    Batas Kuota Penggunaan:
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={couponForm.usage_limit || 0}
                    onChange={(e) => setCouponForm(prev => ({ ...prev, usage_limit: Number(e.target.value) }))}
                    placeholder="0 = Tanpa batas"
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '0.55rem',
                      backgroundColor: theme.surface,
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      fontSize: '0.82rem'
                    }}
                  />
                  <span style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.2rem', display: 'block' }}>
                    Isi 0 untuk penggunaan tanpa batas kuota.
                  </span>
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.35rem' }}>
                    Masa Berlaku Hingga:
                  </label>
                  <input
                    type="date"
                    value={couponForm.expires_at}
                    onChange={(e) => setCouponForm(prev => ({ ...prev, expires_at: e.target.value }))}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '0.55rem',
                      backgroundColor: theme.surface,
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      fontSize: '0.82rem'
                    }}
                  />
                  <span style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.2rem', display: 'block' }}>
                    Kosongkan jika kupon berlaku selamanya.
                  </span>
                </div>
              </div>

              <CouponPlanScopePicker
                value={couponForm.applicable_plans}
                onChange={(nextPlans) => setCouponForm(prev => ({ ...prev, applicable_plans: nextPlans }))}
                plans={couponPlanOptions}
                loadingPlans={loadingCouponPlans}
                isDark={isDark}
                minTouchHeight={40}
                surfaceColor={theme.surface}
                cardAltColor={theme.cardAlt}
                borderColor={theme.border}
                textPrimaryColor={theme.textPrimary}
                textSecondaryColor={theme.textSecondary}
              />

              {/* Status Aktif */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', padding: '0.5rem 0' }}>
                <input
                  type="checkbox"
                  id="coupon_is_active"
                  checked={couponForm.is_active}
                  onChange={(e) => setCouponForm(prev => ({ ...prev, is_active: e.target.checked }))}
                  style={{ accentColor: '#10b981', width: '16px', height: '16px', cursor: 'pointer' }}
                />
                <label htmlFor="coupon_is_active" style={{ fontSize: '0.8rem', fontWeight: 700, color: theme.textPrimary, cursor: 'pointer' }}>
                  Aktifkan kupon ini langsung di sistem pendaftaran &amp; langganan
                </label>
              </div>
              </div>

              {/* Persistent Modal Footer Buttons */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.65rem', borderTop: `1px solid ${theme.border}`, padding: '0.9rem 1.5rem', flexShrink: 0, backgroundColor: theme.cardAlt }}>
                <button
                  type="button"
                  onClick={() => setShowCouponModal(false)}
                  style={{
                    padding: '0.65rem 1.15rem',
                    borderRadius: '0.55rem',
                    backgroundColor: theme.cardAlt,
                    border: `1px solid ${theme.border}`,
                    color: theme.textPrimary,
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingCoupon}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.65rem 1.35rem',
                    borderRadius: '0.55rem',
                    backgroundColor: '#0284c7',
                    border: 'none',
                    color: '#ffffff',
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    cursor: savingCoupon ? 'not-allowed' : 'pointer',
                    boxShadow: '0 4px 12px rgba(2, 132, 199, 0.25)'
                  }}
                >
                  {savingCoupon ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                  <span>{savingCoupon ? 'Menyimpan...' : (editingCoupon ? 'Perbarui Kupon' : 'Simpan Kupon Baru')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showResetRekberConfirmModal && (
        <div
          onClick={() => setShowResetRekberConfirmModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            zIndex: 10050,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem'
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi reset pengaturan rekber"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '460px',
              backgroundColor: theme.surface,
              border: `1px solid ${theme.border}`,
              borderRadius: '1rem',
              padding: '1.5rem',
              boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '0.75rem', backgroundColor: 'rgba(245, 158, 11, 0.14)', color: '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <AlertTriangle size={20} />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: theme.textPrimary }}>
                  Reset Konfigurasi Rekber Syariah?
                </h3>
                <p style={{ margin: '0.4rem 0 0 0', fontSize: '0.84rem', lineHeight: 1.5, color: theme.textSecondary }}>
                  Seluruh nomor WA partner, nama, URL resmi, logo, dan 7 template pesan per kategori akan dikembalikan ke standar resmi pabrik rekbersyariah.com.
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', paddingTop: '0.5rem', borderTop: `1px solid ${theme.border}` }}>
              <button
                type="button"
                onClick={() => setShowResetRekberConfirmModal(false)}
                style={{
                  padding: '0.55rem 1.1rem',
                  borderRadius: '0.55rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: 'transparent',
                  color: theme.textSecondary,
                  fontSize: '0.82rem',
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
                  padding: '0.55rem 1.2rem',
                  borderRadius: '0.55rem',
                  border: 'none',
                  backgroundColor: '#d97706',
                  color: '#ffffff',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  cursor: savingSettings ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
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

      {confirmPortalAction && (
        <div
          onClick={() => { if (!executingConfirmPortalAction) setConfirmPortalAction(null); }}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            zIndex: 10060,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem'
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi tindakan portal"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '440px',
              backgroundColor: theme.surface,
              border: `1px solid ${theme.border}`,
              borderRadius: '1rem',
              padding: '1.5rem',
              boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '0.75rem',
                backgroundColor: confirmPortalAction.tone === 'warning' ? 'rgba(245, 158, 11, 0.14)' : 'rgba(239, 68, 68, 0.14)',
                color: confirmPortalAction.tone === 'warning' ? '#f59e0b' : '#ef4444',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                {confirmPortalAction.tone === 'warning' ? <AlertTriangle size={20} /> : <Trash2 size={20} />}
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: theme.textPrimary }}>
                  {confirmPortalAction.title}
                </h3>
                <p style={{ margin: '0.4rem 0 0 0', fontSize: '0.84rem', lineHeight: 1.5, color: theme.textSecondary }}>
                  {confirmPortalAction.message}
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', paddingTop: '0.5rem', borderTop: `1px solid ${theme.border}` }}>
              <button
                type="button"
                disabled={executingConfirmPortalAction}
                onClick={() => setConfirmPortalAction(null)}
                style={{
                  padding: '0.55rem 1.1rem',
                  borderRadius: '0.55rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: 'transparent',
                  color: theme.textSecondary,
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: executingConfirmPortalAction ? 'not-allowed' : 'pointer'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={executingConfirmPortalAction}
                onClick={async () => {
                  if (!confirmPortalAction) return;
                  setExecutingConfirmPortalAction(true);
                  try {
                    await confirmPortalAction.onConfirm();
                    setConfirmPortalAction(null);
                  } finally {
                    setExecutingConfirmPortalAction(false);
                  }
                }}
                style={{
                  padding: '0.55rem 1.2rem',
                  borderRadius: '0.55rem',
                  border: 'none',
                  backgroundColor: confirmPortalAction.tone === 'warning' ? '#d97706' : '#ef4444',
                  color: '#ffffff',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  cursor: executingConfirmPortalAction ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  opacity: executingConfirmPortalAction ? 0.75 : 1
                }}
              >
                {executingConfirmPortalAction && <Loader2 size={14} className="animate-spin" />}
                <span>{confirmPortalAction.confirmLabel}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <ImpactConfirmDialog
        open={Boolean(pendingProofConfirm)}
        device="desktop"
        isDark={isDark}
        tone={pendingProofConfirm?.targetStatus === 'active' ? 'success' : 'warning'}
        title={
          pendingProofConfirm?.targetStatus === 'active'
            ? 'Terima Pembayaran & Aktifkan Paket Pro?'
            : 'Kembalikan Pesanan ke Antrean Pending?'
        }
        subtitle={
          pendingProofConfirm
            ? `${pendingProofConfirm.desc.storeName} • Invoice #${pendingProofConfirm.desc.orderNumber}`
            : ''
        }
        details={
          pendingProofConfirm
            ? [
                {
                  label: 'Katalog',
                  value: `${pendingProofConfirm.desc.storeName}${pendingProofConfirm.desc.storeSlug ? ` (/${pendingProofConfirm.desc.storeSlug})` : ''}`,
                },
                { label: 'Nomor Invoice', value: `#${pendingProofConfirm.desc.orderNumber}` },
                {
                  label: 'Nominal Tagihan',
                  value:
                    pendingProofConfirm.desc.finalAmount === 0
                      ? 'GRATIS (Rp 0)'
                      : `Rp ${pendingProofConfirm.desc.finalAmount.toLocaleString('id-ID')}`,
                  tone: 'success',
                },
                { label: 'Paket Tujuan', value: pendingProofConfirm.desc.planLabel },
              ]
            : []
        }
        impactList={
          pendingProofConfirm?.targetStatus === 'active'
            ? [
                'Status langganan katalog langsung ditingkatkan ke paket Pro aktif.',
                'Kuota item, kapasitas storage Pro, dan badge Terverifikasi Pro langsung aktif.',
                'Email konfirmasi aktivasi & notifikasi in-app dikirim otomatis ke merchant.',
              ]
            : [
                'Status pesanan dikembalikan ke antrean menunggu verifikasi (pending_verification).',
                'Apabila paket Pro sebelumnya aktif dari invoice ini, status langganan akan disesuaikan ulang.',
                'Perubahan dicatat dalam audit trail keuangan platform.',
              ]
        }
        confirmLabel={
          pendingProofConfirm?.targetStatus === 'active'
            ? 'Ya, Aktifkan Paket Pro'
            : 'Ya, Kembalikan ke Pending'
        }
        busy={Boolean(actionLoading)}
        onConfirm={async () => {
          if (!pendingProofConfirm) return;
          const { order, targetStatus } = pendingProofConfirm;
          setPendingProofConfirm(null);
          await handleUpdateOrderStatus(order.id, targetStatus);
        }}
        onCancel={() => setPendingProofConfirm(null)}
      />
    </>
  );
};
