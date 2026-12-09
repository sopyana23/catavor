import React from 'react';
import { formatSupportDateTime, getFirstName, getMerchantDisplayName, getStoreDisplayName, getStorePlanBadge, getUserRequesterName } from '../utils/platformPortalHelpers';
import { resolveTicketMessageCount, resolveTicketStoreTitle } from '../../../shared/support/supportHelpers';
import { DesktopCustomSelect } from '../components/DesktopCustomSelect';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { SafeImage } from '../components/SafeImage';
import { AlertCircle, AlertTriangle, ArrowLeft, Bot, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Clock, Download, Eye, FileText, Filter, Image as ImageIcon, Inbox, Lock, MessageSquare, Paperclip, RefreshCw, Search, Send, ShieldCheck, Star, Store, Tag, User, UserCheck, UserPlus, X, Zap } from 'lucide-react';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface PlatformSupportHelpdeskViewProps {
  actionLoading: any;
  actionRequiredTicketsCount: any;
  activePresences: any[];
  activeTriageFilter: any;
  assigningTicketId: any;
  canReplySupport: any;
  currentUser: any;
  desktopTicketCategoryOptions: any;
  desktopTicketPriorityOptions: any;
  fetchCannedTemplates: (...args: any[]) => any;
  fetchTickets: (...args: any[]) => any;
  getTicketStatusMeta: (...args: any[]) => any;
  handleAdminReply: (...args: any[]) => any;
  handleAssignTicket: (...args: any[]) => any;
  handleCloseTicketChat: (...args: any[]) => any;
  handleDownloadDocument: (...args: any[]) => any;
  handleOpenTicketChat: (...args: any[]) => any;
  handleTriageFilterChange: (...args: any[]) => any;
  handleUpdateTicketStatus: (...args: any[]) => any;
  handleUploadTicketAttachment: (...args: any[]) => any;
  inProgressTicketsCount: any;
  isDark: any;
  isInternalNote: any;
  isUploadingTicketAttachment: any;
  messagesEndRef: React.MutableRefObject<any>;
  mobileTicketTextareaRef: React.MutableRefObject<any>;
  openDocumentPreview: (...args: any[]) => any;
  replyText: any;
  resolvedTicketsCount: any;
  resolvedTimeRangeFilter: any;
  selectedTicket: any;
  setIsInternalNote: FlexibleSetter;
  setReplyText: FlexibleSetter;
  setResolvedTimeRangeFilter: FlexibleSetter;
  setShowFooterStatusMenu: FlexibleSetter;
  setShowTemplateModal: FlexibleSetter;
  setTicketAssignedFilter: FlexibleSetter;
  setTicketCategoryFilter: FlexibleSetter;
  setTicketPriorityFilter: FlexibleSetter;
  setTicketReplyAttachments: FlexibleSetter;
  setTicketSearchQuery: FlexibleSetter;
  setTicketSlaFilter: FlexibleSetter;
  setTicketsJumpPage: FlexibleSetter;
  sortedTickets: any[];
  supportTriageStatusOptions: any[];
  theme: any;
  ticketAssignedFilter: any;
  ticketCategoryFilter: any;
  ticketDetailsLoading: any;
  ticketPriorityFilter: any;
  ticketReplyAttachments: any[];
  ticketSearchQuery: any;
  ticketSlaFilter: any;
  tickets: any[];
  ticketsFilter: any;
  ticketsJumpPage: any;
  ticketsLoading: any;
  ticketsMetrics: any;
  ticketsPagination: any;
  totalTicketsCount: any;
  urgentTicketsCount: any;
  waitingUserTicketsCount: any;
}

export const PlatformSupportHelpdeskView: React.FC<PlatformSupportHelpdeskViewProps> = ({
  actionLoading,
  actionRequiredTicketsCount,
  activePresences,
  activeTriageFilter,
  assigningTicketId,
  canReplySupport,
  currentUser,
  desktopTicketCategoryOptions,
  desktopTicketPriorityOptions,
  fetchCannedTemplates,
  fetchTickets,
  getTicketStatusMeta,
  handleAdminReply,
  handleAssignTicket,
  handleCloseTicketChat,
  handleDownloadDocument,
  handleOpenTicketChat,
  handleTriageFilterChange,
  handleUpdateTicketStatus,
  handleUploadTicketAttachment,
  inProgressTicketsCount,
  isDark,
  isInternalNote,
  isUploadingTicketAttachment,
  messagesEndRef,
  mobileTicketTextareaRef,
  openDocumentPreview,
  replyText,
  resolvedTicketsCount,
  resolvedTimeRangeFilter,
  selectedTicket,
  setIsInternalNote,
  setReplyText,
  setResolvedTimeRangeFilter,
  setShowFooterStatusMenu,
  setShowTemplateModal,
  setTicketAssignedFilter,
  setTicketCategoryFilter,
  setTicketPriorityFilter,
  setTicketReplyAttachments,
  setTicketSearchQuery,
  setTicketSlaFilter,
  setTicketsJumpPage,
  sortedTickets,
  supportTriageStatusOptions,
  theme,
  ticketAssignedFilter,
  ticketCategoryFilter,
  ticketDetailsLoading,
  ticketPriorityFilter,
  ticketReplyAttachments,
  ticketSearchQuery,
  ticketSlaFilter,
  tickets,
  ticketsFilter,
  ticketsJumpPage,
  ticketsLoading,
  ticketsMetrics,
  ticketsPagination,
  totalTicketsCount,
  urgentTicketsCount,
  waitingUserTicketsCount,
}) => {
  return (
    <>
      {<ErrorBoundary sectionName="Pusat Bantuan & Helpdesk">
        {selectedTicket ? (
          /* ----------------------------------------------------------------------- */
          /* 4A. TICKET CONVERSATION CHAT ROOM (DETAIL THREAD PERCAKAPAN)             */
          /* ----------------------------------------------------------------------- */
          <div key={`portal-desktop-ticket-detail-${selectedTicket.id}`} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', paddingBottom: '140px', maxWidth: '1440px', margin: '0 auto', width: '100%' }}>
            {/* Agent Collision Warning Banner (Fase 5) */}
            {activePresences.filter((p: any) => (p.admin_id ?? p.user_id) !== currentUser?.id).length > 0 && (
              <div style={{
                padding: '0.75rem 1rem',
                borderRadius: '0.85rem',
                backgroundColor: isDark ? 'rgba(239, 68, 68, 0.16)' : 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                color: isDark ? '#fca5a5' : '#b91c1c',
                fontSize: '0.75rem',
                fontWeight: 700,
                boxShadow: '0 2px 10px rgba(239, 68, 68, 0.15)'
              }}>
                <AlertTriangle size={17} style={{ flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <span>
                    <strong>{activePresences.filter((p: any) => (p.admin_id ?? p.user_id) !== currentUser?.id).map((p: any) => p.admin_name).join(', ')}</strong> juga sedang membuka tiket ini
                    {activePresences.filter((p: any) => (p.admin_id ?? p.user_id) !== currentUser?.id).some((p: any) => p.is_typing) ? ' dan sedang mengetik balasan...' : '.'}
                  </span>
                </div>
              </div>
            )}

            {/* 1. Ticket Meta & Status Controller Header Card */}
            <div style={{
              padding: '1rem 1.15rem',
              borderRadius: '1.2rem',
              backgroundColor: theme.surface,
              border: `1px solid ${theme.border}`,
              boxShadow: theme.cardShadow,
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem'
            }}>
              {/* Back to Ticket List Button (Desktop & Tablet) */}
              <div>
                <button
                  type="button"
                  onClick={handleCloseTicketChat}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.35rem 0.75rem',
                    borderRadius: '0.55rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : '#f8fafc',
                    color: theme.textSecondary,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = isDark ? 'rgba(255, 255, 255, 0.1)' : '#f1f5f9';
                    e.currentTarget.style.color = theme.textPrimary;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = isDark ? 'rgba(255, 255, 255, 0.05)' : '#f8fafc';
                    e.currentTarget.style.color = theme.textSecondary;
                  }}
                >
                  <ArrowLeft size={14} />
                  <span>Kembali ke Daftar Tiket</span>
                </button>
              </div>

              {/* Subject, Ticket Number & Date */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', backgroundColor: 'rgba(6, 182, 212, 0.1)', padding: '0.15rem 0.45rem', borderRadius: '4px', border: '1px solid rgba(6, 182, 212, 0.25)', marginBottom: '0.25rem' }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: isDark ? '#22d3ee' : '#0e7490', letterSpacing: '0.02em', textTransform: 'uppercase', fontFamily: 'monospace' }}>
                      {selectedTicket.ticket_number || `#TCK-${selectedTicket.id}`}
                    </span>
                  </div>
                  <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800, color: theme.textPrimary, letterSpacing: '-0.01em', lineHeight: 1.35 }}>
                    {selectedTicket.subject || 'Tiket Pertanyaan Pengguna'}
                  </h3>
                </div>
                <span style={{ fontSize: '0.66rem', color: theme.textMuted, whiteSpace: 'nowrap', paddingTop: '0.15rem', fontWeight: 600 }}>
                  {formatSupportDateTime(selectedTicket.created_at)}
                </span>
              </div>

              {/* Merchant Identity & Meta Chips */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
                {/* Store Profile Identity Chip */}
                <div style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.22rem 0.6rem',
                  borderRadius: '0.5rem',
                  backgroundColor: 'rgba(56, 189, 248, 0.12)',
                  color: isDark ? '#38bdf8' : '#0369a1',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  fontSize: '0.68rem',
                  fontWeight: 800
                }}>
                  <Store size={12} />
                  <span>{getStoreDisplayName(selectedTicket)}</span>
                  <span style={{
                    fontSize: '0.55rem',
                    padding: '0.06rem 0.35rem',
                    borderRadius: '4px',
                    background: ['ENTERPRISE', 'PRO_BUSINESS'].includes(getStorePlanBadge(selectedTicket))
                      ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)'
                      : ['PRO', 'PRO_STARTER'].includes(getStorePlanBadge(selectedTicket))
                        ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)'
                        : (isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(100, 116, 139, 0.15)'),
                    color: ['ENTERPRISE', 'PRO_BUSINESS', 'PRO', 'PRO_STARTER'].includes(getStorePlanBadge(selectedTicket)) ? '#ffffff' : (isDark ? '#94a3b8' : '#475569'),
                    fontWeight: 800,
                    letterSpacing: '0.03em',
                    boxShadow: ['ENTERPRISE', 'PRO_BUSINESS'].includes(getStorePlanBadge(selectedTicket))
                      ? '0 1px 3px rgba(217, 119, 6, 0.35)'
                      : ['PRO', 'PRO_STARTER'].includes(getStorePlanBadge(selectedTicket))
                        ? '0 1px 3px rgba(2, 132, 199, 0.3)'
                        : 'none'
                  }}>
                    {getStorePlanBadge(selectedTicket)}
                  </span>
                </div>

                {/* Requester / Account Identity Chip */}
                <div style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.22rem 0.55rem',
                  borderRadius: '0.5rem',
                  backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.04)',
                  color: theme.textSecondary,
                  border: `1px solid ${theme.border}`,
                  fontSize: '0.67rem',
                  fontWeight: 600
                }}>
                  <User size={11} style={{ color: theme.textMuted }} />
                  <span style={{ color: theme.textPrimary, fontWeight: 700 }}>{getUserRequesterName(selectedTicket)}</span>
                  {(selectedTicket.user?.email || selectedTicket.user_email) && (
                    <span style={{ opacity: 0.8, fontSize: '0.62rem' }}>
                      ({selectedTicket.user?.email || selectedTicket.user_email})
                    </span>
                  )}
                </div>

                <span style={{
                  fontSize: '0.65rem',
                  fontWeight: 700,
                  padding: '0.2rem 0.55rem',
                  borderRadius: '0.5rem',
                  backgroundColor: theme.cardAlt,
                  color: theme.textSecondary,
                  border: `1px solid ${theme.border}`
                }}>
                  {
                    selectedTicket.category === 'billing' ? 'Keuangan & Langganan' :
                    selectedTicket.category === 'technical' ? 'Kendala Teknis & Bug' :
                    selectedTicket.category === 'catalog_help' ? 'Bantuan Katalog & Item' :
                    selectedTicket.category === 'account' ? 'Akun & Keamanan' : 'Pertanyaan Umum'
                  }
                </span>

                <span style={{
                  fontSize: '0.65rem',
                  fontWeight: 800,
                  padding: '0.2rem 0.55rem',
                  borderRadius: '0.5rem',
                  backgroundColor: selectedTicket.priority === 'urgent' || selectedTicket.priority === 'high' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(6, 182, 212, 0.12)',
                  color: selectedTicket.priority === 'urgent' || selectedTicket.priority === 'high' ? '#ef4444' : '#06b6d4',
                  border: `1px solid ${selectedTicket.priority === 'urgent' || selectedTicket.priority === 'high' ? 'rgba(239, 68, 68, 0.3)' : 'rgba(6, 182, 212, 0.25)'}`
                }}>
                  Urgensi: {String(selectedTicket.priority || 'medium').toUpperCase()}
                </span>

                {/* Status Badge Chip (Clean, compact & opens standard bottom sheet) */}
                {(() => {
                  const statusMeta = getTicketStatusMeta(selectedTicket.status);
                  return (
                    <button
                      type="button"
                      disabled={!canReplySupport}
                      onClick={() => { if (canReplySupport) setShowFooterStatusMenu(true); }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.2rem 0.55rem',
                        borderRadius: '0.5rem',
                        backgroundColor: statusMeta.bg,
                        color: statusMeta.color,
                        border: `1px solid ${statusMeta.border}`,
                        fontSize: '0.65rem',
                        fontWeight: 800,
                        cursor: canReplySupport ? 'pointer' : 'default',
                        transition: 'all 0.15s ease'
                      }}
                      title={canReplySupport ? 'Klik untuk ubah status pengerjaan tiket' : 'Status tiket (Mode Baca Saja)'}
                    >
                      <span style={{
                        width: '7px',
                        height: '7px',
                        borderRadius: '50%',
                        backgroundColor: statusMeta.color,
                        display: 'inline-block',
                        boxShadow: `0 0 6px ${statusMeta.color}88`
                      }} />
                      <span>{statusMeta.label}</span>
                    </button>
                  );
                })()}

                {/* Agent Ownership Pill & Claim / Release Control */}
                {(() => {
                  const assignedId = selectedTicket.assigned_agent_id;
                  const assignedName = selectedTicket.assigned_agent?.name || (assignedId ? `Agen #${assignedId}` : '');
                  const isAssignedToMe = Boolean(assignedId && currentUser?.id && Number(assignedId) === Number(currentUser.id));
                  return (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          fontSize: '0.65rem',
                          fontWeight: 700,
                          padding: '0.2rem 0.55rem',
                          borderRadius: '0.5rem',
                          backgroundColor: assignedId ? 'rgba(16, 185, 129, 0.1)' : theme.cardAlt,
                          color: assignedId ? '#10b981' : theme.textMuted,
                          border: `1px solid ${assignedId ? 'rgba(16, 185, 129, 0.28)' : theme.border}`,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                        }}
                      >
                        <UserCheck size={11} />
                        <span>{assignedId ? (isAssignedToMe ? 'Ditangani Anda' : `PIC: ${assignedName}`) : 'Belum Ditugaskan'}</span>
                      </span>
                      {canReplySupport && (
                        <button
                          type="button"
                          disabled={assigningTicketId === Number(selectedTicket.id)}
                          onClick={() =>
                            handleAssignTicket(
                              selectedTicket.id,
                              isAssignedToMe ? { assigned_agent_id: 0 } : { self: true }
                            )
                          }
                          style={{
                            padding: '0.2rem 0.6rem',
                            borderRadius: '0.5rem',
                            fontSize: '0.65rem',
                            fontWeight: 800,
                            border: `1px solid ${isAssignedToMe ? 'rgba(239, 68, 68, 0.35)' : 'rgba(59, 130, 246, 0.4)'}`,
                            backgroundColor: isAssignedToMe ? 'rgba(239, 68, 68, 0.1)' : 'rgba(59, 130, 246, 0.14)',
                            color: isAssignedToMe ? '#ef4444' : '#3b82f6',
                            cursor: assigningTicketId === Number(selectedTicket.id) ? 'wait' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.28rem',
                          }}
                        >
                          <UserPlus size={11} />
                          <span>{isAssignedToMe ? 'Lepas Penugasan' : 'Klaim Tiket'}</span>
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* CSAT Rating Card if Rated (Fase 2) */}
              {selectedTicket.rating && (
                <div style={{
                  padding: '0.65rem 0.85rem',
                  borderRadius: '0.75rem',
                  backgroundColor: 'rgba(245, 158, 11, 0.08)',
                  border: '1px solid rgba(245, 158, 11, 0.25)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.25rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '0.7rem', fontWeight: 800, color: isDark ? '#fbbf24' : '#92400e', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <Star size={13} fill="#f59e0b" color="#f59e0b" /> Ulasan Kepuasan Merchant (CSAT)
                    </span>
                    <span style={{ fontSize: '0.72rem', fontWeight: 900, color: isDark ? '#fbbf24' : '#92400e' }}>
                      {selectedTicket.rating} / 5 Bintang
                    </span>
                  </div>
                  {selectedTicket.rating_comment && (
                    <p style={{ margin: 0, fontSize: '0.72rem', color: theme.textSecondary, fontStyle: 'italic', lineHeight: 1.4 }}>
                      "{selectedTicket.rating_comment}"
                    </p>
                  )}
                </div>
              )}

              {/* SLA Status Card (Fase 3) */}
              {selectedTicket.sla_due_at && (
                <div style={{
                  padding: '0.55rem 0.75rem',
                  borderRadius: '0.65rem',
                  backgroundColor: selectedTicket.sla_breached ? 'rgba(239, 68, 68, 0.08)' : (selectedTicket.first_response_at ? 'rgba(16, 185, 129, 0.08)' : 'rgba(56, 189, 248, 0.08)'),
                  border: `1px solid ${selectedTicket.sla_breached ? 'rgba(239, 68, 68, 0.25)' : (selectedTicket.first_response_at ? 'rgba(16, 185, 129, 0.25)' : 'rgba(56, 189, 248, 0.25)')}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  color: selectedTicket.sla_breached ? '#ef4444' : (selectedTicket.first_response_at ? '#10b981' : (isDark ? '#38bdf8' : '#0369a1'))
                }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Clock size={12} /> Target Respon Pertama:
                  </span>
                  <span>
                    {selectedTicket.sla_breached ? 'Melewati SLA' : (selectedTicket.first_response_at ? 'Terpenuhi Tepat Waktu' : 'Sedang Berjalan')}
                  </span>
                </div>
              )}

              {/* Two-Stage Lifecycle Grace Period & Locked Banners */}
              {selectedTicket.status === 'resolved' && (
                <div style={{
                  marginTop: '0.65rem',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '0.75rem',
                  backgroundColor: isDark ? 'rgba(16, 185, 129, 0.12)' : 'rgba(16, 185, 129, 0.08)',
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                  color: isDark ? '#34d399' : '#047857',
                  fontSize: '0.74rem',
                  lineHeight: 1.45,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.35rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 800 }}>
                    <CheckCircle2 size={14} color="#10b981" />
                    <span>Tiket Terselesaikan (Masa Sanggah 7 Hari)</span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.7rem' }}>
                    Tiket akan otomatis ditutup permanen (Read-Only) jika tidak ada balasan lebih lanjut dari merchant.
                  </p>
                  {canReplySupport && (
                  <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.15rem' }}>
                    <button
                      type="button"
                      onClick={() => handleUpdateTicketStatus(selectedTicket.id, 'closed')}
                      style={{
                        padding: '0.35rem 0.65rem',
                        borderRadius: '0.45rem',
                        backgroundColor: isDark ? 'rgba(100, 116, 139, 0.2)' : 'rgba(100, 116, 139, 0.1)',
                        border: `1px solid ${isDark ? 'rgba(100, 116, 139, 0.4)' : 'rgba(100, 116, 139, 0.25)'}`,
                        color: isDark ? '#cbd5e1' : '#334155',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem'
                      }}
                    >
                      <Lock size={12} />
                      <span>Kunci &amp; Tutup Sekarang</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateTicketStatus(selectedTicket.id, 'in_progress')}
                      style={{
                        padding: '0.35rem 0.65rem',
                        borderRadius: '0.45rem',
                        backgroundColor: 'transparent',
                        border: `1px solid ${theme.border}`,
                        color: theme.textSecondary,
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem'
                      }}
                    >
                      <RefreshCw size={12} />
                      <span>Buka Kembali</span>
                    </button>
                  </div>
                  )}
                </div>
              )}

              {selectedTicket.status === 'closed' && (
                <div style={{
                  marginTop: '0.65rem',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '0.75rem',
                  backgroundColor: isDark ? 'rgba(100, 116, 139, 0.15)' : 'rgba(100, 116, 139, 0.08)',
                  border: '1px solid rgba(100, 116, 139, 0.35)',
                  color: isDark ? '#94a3b8' : '#475569',
                  fontSize: '0.74rem',
                  lineHeight: 1.45,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 800 }}>
                    <Lock size={14} />
                    <span>Arsip Permanen (Read-Only)</span>
                  </div>
                  {canReplySupport && (
                  <button
                    type="button"
                    onClick={() => handleUpdateTicketStatus(selectedTicket.id, 'in_progress')}
                    style={{
                      padding: '0.25rem 0.6rem',
                      borderRadius: '0.45rem',
                      backgroundColor: isDark ? 'rgba(6, 182, 212, 0.15)' : 'rgba(6, 182, 212, 0.1)',
                      border: '1px solid rgba(6, 182, 212, 0.3)',
                      color: isDark ? '#22d3ee' : '#0e7490',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem'
                    }}
                  >
                    <RefreshCw size={12} />
                    <span>Buka Kembali</span>
                  </button>
                  )}
                </div>
              )}
            </div>

            {/* 2. Messages Thread Stream */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {/* Interactive Message Bubbles Feed */}
              {ticketDetailsLoading ? (
                <div style={{ padding: '2.5rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.8rem' }}>
                  <RefreshCw size={22} className="animate-spin" style={{ margin: '0 auto 0.5rem', display: 'block', color: '#06b6d4' }} />
                  Memuat riwayat percakapan tiket...
                </div>
              ) : (!selectedTicket.messages || selectedTicket.messages.length === 0) ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: theme.textMuted, fontSize: '0.8rem' }}>
                  Belum ada pesan dalam tiket ini.
                </div>
              ) : (
                (() => {
                  const firstUnreadIdx = selectedTicket.messages.findIndex((msg: any) => msg.sender_type === 'user' && !msg.read_at);
                  return selectedTicket.messages.map((msg: any, idx: number) => {
                    const isAgent = msg.sender_type === 'agent' || msg.is_admin;
                    const isInternal = msg.is_internal_note;
                    const isSystemBot = msg.sender_type === 'system';
                    const isInitialInquiry = idx === 0 && !isAgent && !isInternal && !isSystemBot;
                    const showUnreadDivider = firstUnreadIdx > 0 && idx === firstUnreadIdx;

                    return (
                      <React.Fragment key={msg.id || idx}>
                        {showUnreadDivider && (
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.65rem',
                              margin: '0.65rem 0',
                              width: '100%'
                            }}
                          >
                            <div style={{ flex: 1, height: '1px', backgroundColor: 'rgba(6, 182, 212, 0.4)' }} />
                            <span style={{
                              fontSize: '0.64rem',
                              fontWeight: 800,
                              color: isDark ? '#38bdf8' : '#0369a1',
                              backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(2, 132, 199, 0.08)',
                              padding: '0.15rem 0.55rem',
                              borderRadius: '999px',
                              border: '1px solid rgba(6, 182, 212, 0.35)',
                              letterSpacing: '0.02em',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.25rem'
                            }}>
                              <span style={{ display: 'inline-block', width: '4px', height: '4px', borderRadius: '50%', backgroundColor: '#06b6d4' }} />
                              Pesan Baru Belum Terbaca
                            </span>
                            <div style={{ flex: 1, height: '1px', backgroundColor: 'rgba(6, 182, 212, 0.4)' }} />
                          </div>
                        )}

                        {isSystemBot ? (
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              gap: '0.2rem',
                              width: '100%',
                              maxWidth: '100%',
                              boxSizing: 'border-box',
                              margin: '0.35rem 0'
                            }}
                          >
                            <div style={{
                              maxWidth: '96%',
                              width: '100%',
                              boxSizing: 'border-box',
                              overflowWrap: 'anywhere',
                              wordBreak: 'break-word',
                              padding: '0.85rem 1rem',
                              borderRadius: '1rem',
                              backgroundColor: isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(2, 132, 199, 0.06)',
                              border: isDark ? '1px solid rgba(56, 189, 248, 0.28)' : '1px solid rgba(2, 132, 199, 0.2)',
                              color: theme.textPrimary,
                              boxShadow: isDark ? '0 2px 10px rgba(0,0,0,0.2)' : '0 2px 8px rgba(2, 132, 199, 0.04)'
                            }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBottom: '0.35rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                  <Bot size={14} color={isDark ? '#38bdf8' : '#0369a1'} />
                                  <strong style={{ fontSize: '0.74rem', color: isDark ? '#38bdf8' : '#0369a1', fontWeight: 800 }}>
                                    Sistem Otomatis Catavor
                                  </strong>
                                </div>
                                <span style={{ fontSize: '0.62rem', color: theme.textMuted, fontWeight: 600, flexShrink: 0 }}>
                                  {formatSupportDateTime(msg.created_at)}
                                </span>
                              </div>
                              <p style={{ margin: 0, fontSize: '0.82rem', color: theme.textPrimary, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word', overflowWrap: 'anywhere', wordWrap: 'break-word' }}>
                                {msg.message}
                              </p>
                            </div>
                          </div>
                        ) : isInternal ? (
                          <div
                            style={{
                              padding: '0.85rem 1rem',
                              borderRadius: '1rem',
                              backgroundColor: isDark ? 'rgba(245, 158, 11, 0.12)' : 'rgba(245, 158, 11, 0.08)',
                              border: isDark ? '1px dashed rgba(245, 158, 11, 0.45)' : '1px dashed rgba(245, 158, 11, 0.5)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.35rem',
                              maxWidth: '100%',
                              boxSizing: 'border-box',
                              overflowWrap: 'anywhere',
                              wordBreak: 'break-word'
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: '0.7rem', fontWeight: 800, color: isDark ? '#fbbf24' : '#92400e', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                <Lock size={12} /> CATATAN INTERNAL CS (Hanya Terlihat Oleh Tim Admin)
                              </span>
                              <span style={{ fontSize: '0.62rem', color: theme.textMuted, fontWeight: 600 }}>
                                {formatSupportDateTime(msg.created_at)}
                              </span>
                            </div>
                            <div style={{ fontSize: '0.72rem', color: theme.textSecondary, fontWeight: 600 }}>
                              Oleh: {msg.sender?.name || 'Staf Admin'}
                            </div>
                            {msg.message ? (
                              <p style={{ margin: 0, fontSize: '0.82rem', color: theme.textPrimary, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word', overflowWrap: 'anywhere', wordWrap: 'break-word' }}>
                                {msg.message}
                              </p>
                            ) : null}
                            {Array.isArray(msg.attachments) && msg.attachments.length > 0 && (
                              <div style={{ marginTop: '0.5rem', paddingTop: '0.45rem', borderTop: '1px dashed rgba(245, 158, 11, 0.3)', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                                <div style={{ fontSize: '0.67rem', fontWeight: 700, color: isDark ? '#fbbf24' : '#b45309', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                  <Paperclip size={11} /> {msg.attachments.length} Lampiran Internal:
                                </div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                                  {msg.attachments.map((att: any, aIdx: number) => {
                                    const isPDF = (att.file_type || '').includes('pdf') || (att.file_name || '').toLowerCase().endsWith('.pdf') || (att.file_url || '').toLowerCase().endsWith('.pdf');
                                    return (
                                      <div key={aIdx} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.4rem 0.6rem', borderRadius: '0.55rem', backgroundColor: isDark ? 'rgba(15, 23, 42, 0.7)' : '#ffffff', border: '1px solid rgba(245, 158, 11, 0.35)', fontSize: '0.74rem' }}>
                                        {isPDF ? <FileText size={14} color="#ef4444" /> : <ImageIcon size={14} color="#f59e0b" />}
                                        <span style={{ maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 700 }}>{att.file_name || 'Lampiran'}</span>
                                        <button type="button" onClick={(e) => { e.stopPropagation(); openDocumentPreview(att); }} style={{ padding: '0.2rem 0.45rem', borderRadius: '0.35rem', border: 'none', backgroundColor: '#0284c7', color: '#ffffff', fontSize: '0.68rem', fontWeight: 700, cursor: 'pointer' }}>Preview</button>
                                        <button type="button" onClick={(e) => handleDownloadDocument(att, e)} style={{ padding: '0.2rem 0.45rem', borderRadius: '0.35rem', border: `1px solid ${theme.border}`, backgroundColor: 'transparent', color: theme.textPrimary, fontSize: '0.68rem', fontWeight: 600, cursor: 'pointer' }}>Unduh</button>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: isAgent ? 'flex-end' : 'flex-start',
                              gap: '0.2rem',
                              maxWidth: '100%',
                              boxSizing: 'border-box'
                            }}
                          >
                            <div style={{
                              maxWidth: isInitialInquiry ? '100%' : '90%',
                              width: isInitialInquiry ? '100%' : 'auto',
                              minWidth: (msg.attachments && msg.attachments.length > 0) ? '250px' : undefined,
                              boxSizing: 'border-box',
                              overflowWrap: 'anywhere',
                              wordBreak: 'break-word',
                              padding: '0.95rem 1.1rem',
                              borderRadius: isInitialInquiry 
                                ? '1.15rem' 
                                : isAgent 
                                  ? '1.1rem 1.1rem 0.25rem 1.1rem' 
                                  : '1.1rem 1.1rem 1.1rem 0.25rem',
                              backgroundColor: isInitialInquiry
                                ? (isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(2, 132, 199, 0.05)')
                                : isAgent 
                                  ? (isDark ? 'rgba(6, 182, 212, 0.18)' : 'rgba(2, 132, 199, 0.12)')
                                  : theme.surface,
                              color: theme.textPrimary,
                              border: isInitialInquiry
                                ? (isDark ? '1px solid rgba(56, 189, 248, 0.35)' : '1px solid rgba(2, 132, 199, 0.25)')
                                : isAgent 
                                  ? (isDark ? '1px solid rgba(6, 182, 212, 0.35)' : '1px solid rgba(2, 132, 199, 0.25)')
                                  : `1px solid ${theme.border}`,
                              boxShadow: isInitialInquiry ? (isDark ? '0 4px 16px rgba(0,0,0,0.3)' : '0 4px 16px rgba(2, 132, 199, 0.08)') : theme.cardShadow
                            }}>
                              {/* Bubble Sender Label & Time */}
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBottom: '0.38rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'wrap' }}>
                                  {isAgent ? (
                                    <ShieldCheck size={13} color="#06b6d4" />
                                  ) : (
                                    <Store size={13} color={isDark ? '#38bdf8' : '#0369a1'} />
                                  )}
                                  <strong style={{ fontSize: '0.74rem', color: isAgent ? '#06b6d4' : (isDark ? '#38bdf8' : '#0369a1'), fontWeight: 800 }}>
                                    {isAgent ? (msg.sender?.name || 'Catavor Support (Staf)') : getStoreDisplayName(selectedTicket)}
                                  </strong>
                                  {!isAgent && (
                                    <span style={{ fontSize: '0.62rem', color: theme.textMuted, fontWeight: 600 }}>
                                      ({getUserRequesterName(selectedTicket, msg.sender)})
                                    </span>
                                  )}
                                </div>
                                <span style={{ fontSize: '0.62rem', color: theme.textMuted, fontWeight: 600, flexShrink: 0 }}>
                                  {formatSupportDateTime(msg.created_at)}
                                </span>
                              </div>

                              {/* Message Text (Only rendered if message text exists) */}
                              {msg.message ? (
                                <p style={{ margin: 0, fontSize: '0.82rem', color: theme.textPrimary, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word', overflowWrap: 'anywhere', wordWrap: 'break-word' }}>
                                  {msg.message}
                                </p>
                              ) : null}

                              {/* Attached Files & Documents */}
                              {msg.attachments && msg.attachments.length > 0 && (
                                <div style={{ 
                                  marginTop: msg.message ? '0.65rem' : '0.2rem', 
                                  paddingTop: msg.message ? '0.5rem' : '0', 
                                  borderTop: msg.message ? `1px solid ${theme.border}` : 'none' 
                                }}>
                                  <div style={{ fontSize: '0.67rem', fontWeight: 700, color: theme.textSecondary, marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                    <Paperclip size={11} color={isAgent ? '#06b6d4' : '#38bdf8'} /> {msg.attachments.length} Lampiran Berkas:
                                  </div>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                                    {msg.attachments.map((att: any, aIdx: number) => {
                                      const isPDF = (att.file_type || '').includes('pdf') || 
                                        (att.file_name || '').toLowerCase().endsWith('.pdf') || 
                                        (att.file_url || '').toLowerCase().endsWith('.pdf');
                                      const isImage = (att.file_type && att.file_type.startsWith('image/')) || 
                                        /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_name || '') || 
                                        /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_url || '');

                                      return (
                                        <div
                                          key={aIdx}
                                          role="button"
                                          tabIndex={0}
                                          style={{
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '0.55rem',
                                            padding: '0.65rem 0.75rem',
                                            borderRadius: '0.8rem',
                                            backgroundColor: isDark 
                                              ? (isAgent ? 'rgba(15, 23, 42, 0.75)' : 'rgba(255, 255, 255, 0.05)')
                                              : (isAgent ? '#ffffff' : '#f8fafc'),
                                            border: isDark
                                              ? (isAgent ? '1px solid rgba(6, 182, 212, 0.35)' : '1px solid rgba(255, 255, 255, 0.12)')
                                              : (isAgent ? '1px solid rgba(2, 132, 199, 0.25)' : '1px solid #e2e8f0'),
                                            boxShadow: isDark
                                              ? '0 2px 10px rgba(0, 0, 0, 0.3)'
                                              : (isAgent ? '0 2px 10px rgba(2, 132, 199, 0.08)' : '0 2px 8px rgba(15, 23, 42, 0.05)'),
                                            color: isDark ? '#ffffff' : '#0f172a',
                                            minWidth: '220px',
                                            maxWidth: '380px',
                                            width: '100%',
                                            boxSizing: 'border-box',
                                            transition: 'all 0.15s ease'
                                          }}
                                        >
                                          {/* Tier 1: File Header Info */}
                                          <div
                                            onClick={() => openDocumentPreview(att)}
                                            style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', width: '100%' }}
                                            title="Klik untuk pratinjau berkas di aplikasi"
                                          >
                                            <div style={{
                                              width: '36px',
                                              height: '36px',
                                              borderRadius: '0.5rem',
                                              backgroundColor: isPDF 
                                                ? (isDark ? 'rgba(239, 68, 68, 0.18)' : '#fee2e2')
                                                : (isDark ? 'rgba(14, 165, 233, 0.18)' : '#e0f2fe'),
                                              border: isPDF
                                                ? (isDark ? '1px solid rgba(239, 68, 68, 0.4)' : '1px solid #fca5a5')
                                                : (isDark ? '1px solid rgba(14, 165, 233, 0.4)' : '1px solid #bae6fd'),
                                              display: 'flex',
                                              alignItems: 'center',
                                              justifyContent: 'center',
                                              flexShrink: 0
                                            }}>
                                              {isPDF ? (
                                                <FileText size={18} color={isDark ? '#f87171' : '#dc2626'} />
                                              ) : (
                                                <ImageIcon size={18} color={isDark ? '#38bdf8' : '#0369a1'} />
                                              )}
                                            </div>
                                            <div style={{ minWidth: 0, flex: 1 }}>
                                              <div style={{
                                                fontWeight: 700,
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                whiteSpace: 'nowrap',
                                                fontSize: '0.78rem',
                                                color: isDark ? '#ffffff' : '#0f172a',
                                                lineHeight: 1.3
                                              }}>
                                                {att.file_name || (isPDF ? 'Dokumen.pdf' : isImage ? 'Lampiran_Gambar.jpg' : 'Berkas_Lampiran')}
                                              </div>
                                              <div style={{
                                                fontSize: '0.65rem',
                                                color: isDark ? '#94a3b8' : '#64748b',
                                                marginTop: '0.12rem',
                                                fontWeight: 600,
                                                whiteSpace: 'nowrap',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis'
                                              }}>
                                                {isPDF ? 'Dokumen PDF' : isImage ? 'Lampiran Gambar' : 'Berkas Lampiran'} {att.file_size ? `• ${(att.file_size / 1024).toFixed(0)} KB` : ''}
                                              </div>
                                            </div>
                                          </div>

                                          {/* Tier 2: Action Buttons Row */}
                                          <div style={{
                                            display: 'grid',
                                            gridTemplateColumns: '1fr 1fr',
                                            gap: '0.45rem',
                                            paddingTop: '0.5rem',
                                            borderTop: isDark
                                              ? (isAgent ? '1px solid rgba(6, 182, 212, 0.25)' : '1px solid rgba(255, 255, 255, 0.1)')
                                              : (isAgent ? '1px solid rgba(2, 132, 199, 0.15)' : '1px solid #e2e8f0'),
                                            width: '100%',
                                            boxSizing: 'border-box'
                                          }}>
                                            <button
                                              type="button"
                                              onClick={(e) => { e.stopPropagation(); openDocumentPreview(att); }}
                                              style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '0.3rem',
                                                padding: '0.38rem 0.5rem',
                                                borderRadius: '0.45rem',
                                                backgroundColor: isDark ? '#0ea5e9' : '#0284c7',
                                                color: '#ffffff',
                                                border: 'none',
                                                fontSize: '0.72rem',
                                                fontWeight: 700,
                                                cursor: 'pointer',
                                                boxShadow: isDark ? '0 2px 10px rgba(14, 165, 233, 0.35)' : '0 2px 8px rgba(2, 132, 199, 0.25)'
                                              }}
                                              title="Lihat Pratinjau Berkas"
                                            >
                                              <Eye size={12} strokeWidth={2.2} /> Preview
                                            </button>
                                            <button
                                              type="button"
                                              onClick={(e) => handleDownloadDocument(att, e)}
                                              style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '0.3rem',
                                                padding: '0.38rem 0.5rem',
                                                borderRadius: '0.45rem',
                                                backgroundColor: isDark 
                                                  ? 'rgba(255, 255, 255, 0.08)' 
                                                  : (isAgent ? 'rgba(2, 132, 199, 0.06)' : '#ffffff'),
                                                color: isDark 
                                                  ? '#f8fafc' 
                                                  : (isAgent ? '#0369a1' : '#334155'),
                                                border: isDark 
                                                  ? '1px solid rgba(255, 255, 255, 0.2)' 
                                                  : (isAgent ? '1px solid rgba(2, 132, 199, 0.3)' : '1px solid #cbd5e1'),
                                                fontSize: '0.72rem',
                                                fontWeight: 700,
                                                cursor: 'pointer'
                                              }}
                                              title="Unduh Berkas ke Perangkat"
                                            >
                                              <Download size={12} strokeWidth={2.2} /> Unduh
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </React.Fragment>
                    );
                  });
                })()
              )}
              {/* Anchor for Auto-Scroll to bottom */}
              <div ref={messagesEndRef} />
            </div>

            {/* 3. Sleek Executive Bottom Reply Composer (Sticky inside main chat pane so sidebar is never overlapped) */}
            {selectedTicket.status === 'closed' ? (
              <div style={{
                position: 'sticky',
                bottom: 0,
                width: '100%',
                marginTop: '0.75rem',
                padding: '0.85rem 1.25rem calc(0.85rem + env(safe-area-inset-bottom, 0px)) 1.25rem',
                backgroundColor: isDark ? 'rgba(15, 23, 42, 0.96)' : 'rgba(255, 255, 255, 0.97)',
                backdropFilter: 'blur(24px)',
                WebkitBackdropFilter: 'blur(24px)',
                borderTop: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)'}`,
                borderLeft: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)'}`,
                borderRight: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)'}`,
                borderRadius: '0.85rem 0.85rem 0 0',
                zIndex: 40,
                boxShadow: isDark ? '0 -8px 30px rgba(0,0,0,0.5)' : '0 -6px 20px rgba(0,0,0,0.06)',
                textAlign: 'center',
                boxSizing: 'border-box'
              }}>
                <div style={{
                  padding: '0.65rem 0.85rem',
                  borderRadius: '0.75rem',
                  backgroundColor: theme.cardAlt,
                  color: theme.textMuted,
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem',
                  border: `1px solid ${theme.border}`
                }}>
                  <Lock size={14} />
                  <span>Tiket telah ditutup permanen (Read-Only). Balasan dinonaktifkan.</span>
                </div>
              </div>
            ) : (
              <div style={{
                position: 'sticky',
                bottom: 0,
                width: '100%',
                marginTop: '0.75rem',
                padding: '0.65rem 1.25rem calc(0.65rem + env(safe-area-inset-bottom, 0px)) 1.25rem',
                backgroundColor: isDark ? 'rgba(15, 23, 42, 0.96)' : 'rgba(255, 255, 255, 0.97)',
                backdropFilter: 'blur(24px)',
                WebkitBackdropFilter: 'blur(24px)',
                borderTop: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)'}`,
                borderLeft: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)'}`,
                borderRight: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)'}`,
                borderRadius: '0.85rem 0.85rem 0 0',
                zIndex: 40,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.55rem',
                boxShadow: isDark ? '0 -8px 30px rgba(0,0,0,0.5)' : '0 -6px 20px rgba(0,0,0,0.06)',
                boxSizing: 'border-box'
              }}>
                {/* Segmented Mode Control (Full Width 2-Tabs) */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '0.3rem',
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : '#f1f5f9',
                borderRadius: '0.65rem',
                padding: '3px',
                border: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)'}`
              }}>
                <button
                  type="button"
                  onClick={() => setIsInternalNote(false)}
                  style={{
                    padding: '0.45rem 0.5rem',
                    borderRadius: '0.5rem',
                    fontSize: '0.74rem',
                    fontWeight: !isInternalNote ? 800 : 600,
                    backgroundColor: !isInternalNote ? (isDark ? '#1e293b' : '#ffffff') : 'transparent',
                    color: !isInternalNote ? (isDark ? '#38bdf8' : '#0369a1') : theme.textSecondary,
                    boxShadow: !isInternalNote ? (isDark ? '0 2px 6px rgba(0,0,0,0.3)' : '0 1px 4px rgba(0,0,0,0.06)') : 'none',
                    border: !isInternalNote ? `1px solid ${isDark ? 'rgba(56, 189, 248, 0.25)' : 'rgba(0,0,0,0.06)'}` : '1px solid transparent',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem',
                    whiteSpace: 'nowrap',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <span>Balas Merchant</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsInternalNote(true)}
                  style={{
                    padding: '0.45rem 0.5rem',
                    borderRadius: '0.5rem',
                    fontSize: '0.74rem',
                    fontWeight: isInternalNote ? 800 : 600,
                    backgroundColor: isInternalNote ? (isDark ? 'rgba(245, 158, 11, 0.2)' : 'rgba(245, 158, 11, 0.15)') : 'transparent',
                    color: isInternalNote ? (isDark ? '#fbbf24' : '#b45309') : theme.textSecondary,
                    boxShadow: isInternalNote ? '0 2px 6px rgba(245, 158, 11, 0.15)' : 'none',
                    border: isInternalNote ? '1px solid rgba(245, 158, 11, 0.35)' : '1px solid transparent',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem',
                    whiteSpace: 'nowrap',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <Lock size={12} />
                  <span>Catatan Internal</span>
                </button>
              </div>

              {/* Attachment Previews */}
              {ticketReplyAttachments.length > 0 && (
                <div style={{ display: 'flex', gap: '0.45rem', overflowX: 'auto', padding: '0.2rem 0', alignItems: 'center' }}>
                  {ticketReplyAttachments.map((att, idx) => (
                    <div key={idx} style={{
                      position: 'relative',
                      width: '42px',
                      height: '42px',
                      borderRadius: '0.5rem',
                      overflow: 'hidden',
                      border: `1px solid ${theme.borderStrong}`,
                      flexShrink: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: (att.file_type === 'application/pdf' || att.file_name?.toLowerCase().endsWith('.pdf')) ? 'rgba(239,68,68,0.1)' : 'transparent'
                    }}>
                      {(att.file_type === 'application/pdf' || att.file_name?.toLowerCase().endsWith('.pdf')) ? (
                        <div
                          onClick={() => openDocumentPreview(att)}
                          style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%' }}
                          title="Klik untuk melihat pratinjau dokumen PDF"
                        >
                          <FileText size={20} color="#ef4444" />
                        </div>
                      ) : (
                        <SafeImage
                          src={att.blob_url || att.file_url}
                          alt={att.file_name || "Lampiran"}
                          emptyLabel="Belum ada gambar"
                          errorLabel="Gambar rusak"
                          compact={true}
                          objectFit="cover"
                          isDark={isDark}
                          onPreview={() => openDocumentPreview(att)}
                          title="Klik untuk melihat pratinjau gambar"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => setTicketReplyAttachments((prev: any[]) => prev.filter((_: any, i: number) => i !== idx))}
                        style={{
                          position: 'absolute',
                          top: 2,
                          right: 2,
                          width: '16px',
                          height: '16px',
                          borderRadius: '50%',
                          backgroundColor: 'rgba(15, 23, 42, 0.85)',
                          color: '#ffffff',
                          border: 'none',
                          fontSize: '0.6rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          padding: 0
                        }}
                        aria-label="Hapus lampiran foto"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                  <span style={{ fontSize: '0.68rem', color: theme.textSecondary }}>
                    {ticketReplyAttachments.length} lampiran foto
                  </span>
                </div>
              )}

              {/* Quick Action Toolbar Strip: Status Capsule Pill on Left, Template Capsule Pill on Right */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.15rem 0.1rem 0.35rem',
                gap: '0.45rem',
                width: '100%',
                boxSizing: 'border-box'
              }}>
                {/* Left: Premium Interactive Ticket Status Pill */}
                {(() => {
                  const statusMeta = getTicketStatusMeta(selectedTicket.status);
                  return (
                    <button
                      type="button"
                      onClick={() => setShowFooterStatusMenu(true)}
                      style={{
                        height: '32px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0 0.65rem',
                        borderRadius: '999px',
                        backgroundColor: statusMeta.bg,
                        color: statusMeta.color,
                        border: `1.5px solid ${statusMeta.border}`,
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        boxShadow: isDark ? '0 2px 8px rgba(0,0,0,0.25)' : '0 1px 4px rgba(0,0,0,0.06)',
                        transition: 'all 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
                        minWidth: 0,
                        flexShrink: 1
                      }}
                      title="Ubah Status Pengerjaan Tiket"
                    >
                      <span style={{
                        width: '7px',
                        height: '7px',
                        borderRadius: '50%',
                        backgroundColor: statusMeta.color,
                        display: 'inline-block',
                        boxShadow: `0 0 6px ${statusMeta.color}88`,
                        flexShrink: 0
                      }} />
                      <span style={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}>
                        Status: <span style={{ textDecoration: 'underline', textUnderlineOffset: '2px' }}>{statusMeta.shortLabel}</span>
                      </span>
                      <ChevronDown size={12} strokeWidth={2.5} style={{ opacity: 0.8, flexShrink: 0 }} />
                    </button>
                  );
                })()}

                {/* Right: Premium Quick Reply Canned Response Templates Pill */}
                <button
                  type="button"
                  onClick={() => {
                    fetchCannedTemplates(1, '', 'all', 100, false, true);
                    setShowTemplateModal(true);
                  }}
                  style={{
                    height: '32px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0 0.65rem',
                    borderRadius: '999px',
                    backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(2, 132, 199, 0.08)',
                    color: isDark ? '#38bdf8' : '#0369a1',
                    border: `1.5px solid ${isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(2, 132, 199, 0.22)'}`,
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: isDark ? '0 2px 8px rgba(0,0,0,0.2)' : '0 1px 4px rgba(0,0,0,0.05)',
                    transition: 'all 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
                    flexShrink: 0
                  }}
                  title="Gunakan Template Balasan Cepat (Canned Responses)"
                >
                  <Zap size={13} strokeWidth={2.5} style={{ flexShrink: 0 }} />
                  <span style={{ whiteSpace: 'nowrap' }}>Template Balasan</span>
                </button>
              </div>

              {/* Input Bar Row */}
              {!canReplySupport ? (
                <div style={{
                  padding: '0.85rem 1rem',
                  borderRadius: '0.85rem',
                  backgroundColor: theme.cardAlt,
                  border: `1px solid ${theme.border}`,
                  color: theme.textMuted,
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  justifyContent: 'center'
                }}>
                  <Lock size={15} />
                  <span>Mode Hanya Baca: Akun Anda memiliki izin melihat riwayat (support:tickets:read), namun tidak memiliki wewenang membalas tiket (support:tickets:reply).</span>
                </div>
              ) : (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  backgroundColor: isInternalNote 
                    ? (isDark ? 'rgba(245, 158, 11, 0.08)' : 'rgba(245, 158, 11, 0.05)')
                    : (isDark ? '#1e293b' : '#ffffff'),
                  borderRadius: '0.85rem',
                  padding: '0.35rem 0.45rem 0.35rem 0.65rem',
                  border: isInternalNote 
                    ? `1.5px solid ${isDark ? 'rgba(245, 158, 11, 0.4)' : 'rgba(245, 158, 11, 0.4)'}`
                    : `1.5px solid ${isDark ? 'rgba(255, 255, 255, 0.12)' : '#cbd5e1'}`,
                  boxShadow: isDark ? '0 2px 10px rgba(0,0,0,0.2)' : '0 2px 8px rgba(0,0,0,0.04)'
                }}>
                  <input
                    type="file"
                    id="admin-ticket-reply-file"
                    multiple
                    accept="image/png, image/jpeg, image/webp, application/pdf, .pdf"
                    style={{ display: 'none' }}
                    onChange={(e) => handleUploadTicketAttachment(e.target.files)}
                  />

                  {/* Paperclip Button */}
                  <button
                    type="button"
                    disabled={isUploadingTicketAttachment || ticketReplyAttachments.length >= 5}
                    onClick={() => document.getElementById('admin-ticket-reply-file')?.click()}
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '0.55rem',
                      backgroundColor: 'transparent',
                      border: 'none',
                      color: isDark ? '#94a3b8' : '#64748b',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      flexShrink: 0,
                      padding: 0
                    }}
                    title="Lampirkan File / Berkas (Foto atau PDF)"
                  >
                    {isUploadingTicketAttachment ? <RefreshCw size={15} className="animate-spin" /> : <Paperclip size={18} />}
                  </button>

                  {/* Textarea */}
                  <textarea
                    ref={mobileTicketTextareaRef}
                    rows={1}
                    placeholder={isInternalNote ? "Tulis catatan rahasia internal tim CS..." : "Ketik balasan untuk merchant..."}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    style={{
                      flex: 1,
                      minHeight: '36px',
                      maxHeight: '120px',
                      height: 'auto',
                      padding: '0.45rem 0.35rem',
                      backgroundColor: 'transparent',
                      border: 'none',
                      color: theme.textPrimary,
                      fontSize: '0.84rem',
                      lineHeight: 1.45,
                      resize: 'none',
                      overflowY: 'auto',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />

                  {/* Send Button */}
                  <button
                    type="button"
                    disabled={(!replyText.trim() && ticketReplyAttachments.length === 0) || actionLoading}
                    onClick={() => handleAdminReply(false)}
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '50%',
                      backgroundColor: isInternalNote ? '#f59e0b' : (isDark ? '#38bdf8' : '#0369a1'),
                      color: isInternalNote ? '#000000' : '#ffffff',
                      border: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      flexShrink: 0,
                      opacity: (!replyText.trim() && ticketReplyAttachments.length === 0) || actionLoading ? 0.35 : 1,
                      boxShadow: (!replyText.trim() && ticketReplyAttachments.length === 0) || actionLoading ? 'none' : '0 2px 8px rgba(0,0,0,0.2)',
                      transition: 'all 0.15s ease',
                      padding: 0
                    }}
                    title={isInternalNote ? "Simpan Catatan Internal" : "Kirim Balasan"}
                  >
                    {actionLoading ? <RefreshCw size={15} className="animate-spin" /> : <Send size={16} />}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
          /* ----------------------------------------------------------------------- */
          /* 4B. SUPPORT TICKET QUEUE LIST                                            */
          /* ----------------------------------------------------------------------- */
          <div key="portal-desktop-ticket-list" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', maxWidth: '1440px', margin: '0 auto', width: '100%' }}>
            {/* Quick Metrics Bar for Support Tickets */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.65rem' }}>
              <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.9rem', backgroundColor: theme.surface, border: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                <span style={{ fontSize: '0.66rem', color: theme.textSecondary, fontWeight: 700 }}>Total Tiket</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: theme.textPrimary }}>
                  {totalTicketsCount}
                </span>
              </div>
              <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.9rem', backgroundColor: theme.surface, border: '1px solid rgba(239, 68, 68, 0.35)', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                <span style={{ fontSize: '0.66rem', color: isDark ? '#fca5a5' : '#b91c1c', fontWeight: 700 }}>Perlu Respon</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: isDark ? '#fca5a5' : '#b91c1c' }}>
                  {actionRequiredTicketsCount}
                </span>
              </div>
              <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.9rem', backgroundColor: theme.surface, border: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                <span style={{ fontSize: '0.66rem', color: theme.textSecondary, fontWeight: 700 }}>Diproses</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: isDark ? '#fbbf24' : '#92400e' }}>
                  {inProgressTicketsCount}
                </span>
              </div>
              <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.9rem', backgroundColor: theme.surface, border: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                <span style={{ fontSize: '0.66rem', color: theme.textSecondary, fontWeight: 700 }}>Tunggu Merchant</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: isDark ? '#c084fc' : '#9333ea' }}>
                  {waitingUserTicketsCount}
                </span>
              </div>
              <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.9rem', backgroundColor: theme.surface, border: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                <span style={{ fontSize: '0.66rem', color: theme.textSecondary, fontWeight: 700 }}>Tiket Urgent</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: isDark ? '#fca5a5' : '#b91c1c' }}>
                  {urgentTicketsCount}
                </span>
              </div>
              <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.9rem', backgroundColor: theme.surface, border: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                <span style={{ fontSize: '0.66rem', color: theme.textSecondary, fontWeight: 700 }}>Terselesaikan</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#10b981' }}>
                  {resolvedTicketsCount}
                </span>
              </div>
            </div>

            {/* 1. Instant Search Bar */}
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={15} style={{ position: 'absolute', left: '0.9rem', color: isDark ? '#94a3b8' : '#64748b', pointerEvents: 'none' }} />
              <input
                type="text"
                className={`search-input ${isDark ? 'dark-input' : 'light-input'}`}
                value={ticketSearchQuery}
                onChange={(e) => setTicketSearchQuery(e.target.value)}
                placeholder="Cari No Tiket (#TCK), Merchant, Subjek, Email..."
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
              {ticketSearchQuery && (
                <button
                  type="button"
                  onClick={() => setTicketSearchQuery('')}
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
                  aria-label="Bersihkan pencarian tiket"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* 2. Unified Filter Toolbar (Desktop Native with Strictly Count > 0) */}
            <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
              {/* Status Tiket Dropdown (Desktop Native) */}
              <DesktopCustomSelect
                value={activeTriageFilter}
                onChange={handleTriageFilterChange}
                icon={<Filter size={12} />}
                highlight={activeTriageFilter !== 'all'}
                options={supportTriageStatusOptions.map(opt => ({
                  value: opt.value,
                  label: opt.label,
                  count: opt.count
                }))}
                placeholder="Semua Status Tiket"
                style={{ width: 'auto', minWidth: '175px' }}
                triggerStyle={{
                  height: '34px',
                  padding: '0 0.65rem',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  background: activeTriageFilter !== 'all' ? 'var(--primary-glow)' : theme.surface,
                  backgroundColor: activeTriageFilter !== 'all' ? 'var(--primary-glow)' : theme.surface,
                  borderColor: activeTriageFilter !== 'all' ? 'var(--primary)' : theme.border,
                  color: activeTriageFilter !== 'all' ? 'var(--primary)' : theme.textPrimary
                }}
                dropdownStyle={{
                  minWidth: '200px',
                  background: theme.surface,
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  color: theme.textPrimary
                }}
              />

              {/* Time-Windowing Selector Bar for Selesai / Resolved Tab */}
              {ticketsFilter === 'resolved' && (
                <div style={{ display: 'inline-flex', gap: '0.25rem', alignItems: 'center', padding: '0.15rem 0.35rem', backgroundColor: theme.cardAlt, borderRadius: '0.55rem', border: `1px solid ${theme.border}` }}>
                  {[
                    { id: '30d', label: '30 Hari' },
                    { id: '90d', label: '90 Hari' },
                    { id: 'all', label: 'Semua Riwayat' }
                  ].map(tr => (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => setResolvedTimeRangeFilter(tr.id as any)}
                      style={{
                        padding: '0.2rem 0.5rem',
                        borderRadius: '0.4rem',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        backgroundColor: resolvedTimeRangeFilter === tr.id ? (isDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(16, 185, 129, 0.12)') : 'transparent',
                        color: resolvedTimeRangeFilter === tr.id ? (isDark ? '#34d399' : '#059669') : theme.textMuted,
                        border: 'none',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        transition: 'all 0.12s ease'
                      }}
                    >
                      {tr.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Category Dropdown (Desktop Native - Always Visible & Strictly Count > 0) */}
              <DesktopCustomSelect
                value={ticketCategoryFilter}
                onChange={(val) => setTicketCategoryFilter(val)}
                icon={<Tag size={12} />}
                highlight={ticketCategoryFilter !== 'all'}
                options={desktopTicketCategoryOptions}
                placeholder="Semua Kategori"
                style={{ width: 'auto', minWidth: '160px' }}
                triggerStyle={{
                  height: '34px',
                  padding: '0 0.65rem',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  background: ticketCategoryFilter !== 'all' ? 'var(--primary-glow)' : theme.surface,
                  backgroundColor: ticketCategoryFilter !== 'all' ? 'var(--primary-glow)' : theme.surface,
                  borderColor: ticketCategoryFilter !== 'all' ? 'var(--primary)' : theme.border,
                  color: ticketCategoryFilter !== 'all' ? 'var(--primary)' : theme.textPrimary
                }}
                dropdownStyle={{
                  minWidth: '190px',
                  background: theme.surface,
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  color: theme.textPrimary
                }}
              />

              {/* Priority Dropdown (Desktop Native - Always Visible & Strictly Count > 0) */}
              <DesktopCustomSelect
                value={ticketPriorityFilter}
                onChange={(val) => setTicketPriorityFilter(val)}
                icon={<AlertCircle size={12} />}
                highlight={ticketPriorityFilter !== 'all'}
                options={desktopTicketPriorityOptions}
                placeholder="Semua Prioritas"
                style={{ width: 'auto', minWidth: '160px' }}
                triggerStyle={{
                  height: '34px',
                  padding: '0 0.65rem',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  background: ticketPriorityFilter !== 'all' ? (isDark ? 'rgba(239,68,68,0.18)' : 'rgba(239,68,68,0.1)') : theme.surface,
                  backgroundColor: ticketPriorityFilter !== 'all' ? (isDark ? 'rgba(239,68,68,0.18)' : 'rgba(239,68,68,0.1)') : theme.surface,
                  borderColor: ticketPriorityFilter !== 'all' ? '#ef4444' : theme.border,
                  color: ticketPriorityFilter !== 'all' ? '#ef4444' : theme.textPrimary
                }}
                dropdownStyle={{
                  minWidth: '190px',
                  background: theme.surface,
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  color: theme.textPrimary
                }}
              />

              {/* SLA Filter Toggle (Desktop Native) */}
              <button
                type="button"
                onClick={() => setTicketSlaFilter(prev => prev === 'breached' ? 'all' : 'breached')}
                style={{
                  height: '34px',
                  padding: '0 0.75rem',
                  borderRadius: '0.65rem',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  backgroundColor: ticketSlaFilter === 'breached' ? (isDark ? 'rgba(239, 68, 68, 0.2)' : 'rgba(239, 68, 68, 0.12)') : theme.surface,
                  color: ticketSlaFilter === 'breached' ? '#ef4444' : theme.textSecondary,
                  border: `1px solid ${ticketSlaFilter === 'breached' ? '#ef4444' : theme.border}`,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.15s ease'
                }}
                title="Filter tiket dengan batas waktu respon SLA terlewat"
              >
                <Clock size={13} />
                <span>SLA Lewat</span>
                {(ticketsMetrics.sla_breached ?? 0) > 0 && (
                  <span style={{
                    fontSize: '0.62rem',
                    padding: '0.05rem 0.35rem',
                    borderRadius: '999px',
                    backgroundColor: ticketSlaFilter === 'breached' ? '#ef4444' : (isDark ? 'rgba(239, 68, 68, 0.3)' : 'rgba(239, 68, 68, 0.15)'),
                    color: ticketSlaFilter === 'breached' ? '#ffffff' : '#ef4444',
                    fontWeight: 800
                  }}>
                    {ticketsMetrics.sla_breached}
                  </span>
                )}
              </button>

              {/* Agent Ownership Quick Filters */}
              <button
                type="button"
                onClick={() => setTicketAssignedFilter(prev => prev === 'me' ? 'all' : 'me')}
                style={{
                  height: '34px',
                  padding: '0 0.75rem',
                  borderRadius: '0.65rem',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  backgroundColor: ticketAssignedFilter === 'me' ? 'rgba(59, 130, 246, 0.16)' : theme.surface,
                  color: ticketAssignedFilter === 'me' ? '#3b82f6' : theme.textSecondary,
                  border: `1px solid ${ticketAssignedFilter === 'me' ? '#3b82f6' : theme.border}`,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  whiteSpace: 'nowrap',
                }}
                title="Tampilkan tiket yang Anda klaim"
              >
                <UserCheck size={13} />
                <span>Tiket Saya</span>
              </button>
              <button
                type="button"
                onClick={() => setTicketAssignedFilter(prev => prev === 'unassigned' ? 'all' : 'unassigned')}
                style={{
                  height: '34px',
                  padding: '0 0.75rem',
                  borderRadius: '0.65rem',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  backgroundColor: ticketAssignedFilter === 'unassigned' ? 'rgba(245, 158, 11, 0.16)' : theme.surface,
                  color: ticketAssignedFilter === 'unassigned' ? '#f59e0b' : theme.textSecondary,
                  border: `1px solid ${ticketAssignedFilter === 'unassigned' ? '#f59e0b' : theme.border}`,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  whiteSpace: 'nowrap',
                }}
                title="Tampilkan tiket yang belum ditugaskan"
              >
                <UserPlus size={13} />
                <span>Belum Ditugaskan</span>
              </button>

              {/* Active Filter Indicator & Reset Button */}
              {(ticketsFilter !== 'all' || ticketCategoryFilter !== 'all' || ticketPriorityFilter !== 'all' || ticketSlaFilter !== 'all' || ticketAssignedFilter !== 'all' || Boolean(ticketSearchQuery)) && (
                <button
                  type="button"
                  onClick={() => {
                    handleTriageFilterChange('all');
                    setTicketCategoryFilter('all');
                    setTicketPriorityFilter('all');
                    setTicketSlaFilter('all');
                    setTicketAssignedFilter('all');
                    setTicketSearchQuery('');
                  }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      padding: '0.4rem 0.65rem',
                      borderRadius: '0.65rem',
                      backgroundColor: theme.cardAlt,
                      border: `1px solid ${theme.border}`,
                      color: theme.textMuted,
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      transition: 'all 0.15s ease'
                    }}
                    title="Reset semua filter pencarian"
                  >
                    <X size={12} />
                    <span>Reset</span>
                  </button>
                )}
              </div>

            {/* 5. Tickets Feed (Server-Side Filtered & Paginated with Load More) */}
            {ticketsLoading && tickets.length === 0 ? (
              <div style={{ padding: '3rem 1rem', textAlign: 'center', backgroundColor: theme.surface, borderRadius: '1.15rem', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                <RefreshCw size={26} className="animate-spin" color="var(--primary)" style={{ margin: '0 auto 0.65rem' }} />
                <p style={{ margin: 0, color: theme.textSecondary, fontSize: '0.78rem', fontWeight: 600 }}>
                  Memuat antrean tiket bantuan...
                </p>
              </div>
            ) : tickets.length === 0 ? (
              <div style={{ padding: '2.5rem 1rem', textAlign: 'center', backgroundColor: theme.surface, borderRadius: '1.15rem', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                <Inbox size={36} color="#06b6d4" style={{ margin: '0 auto 0.65rem' }} />
                <h4 style={{ margin: 0, color: theme.textPrimary, fontSize: '0.92rem', fontWeight: 800 }}>
                  {ticketSearchQuery || ticketsFilter !== 'all' || ticketCategoryFilter !== 'all' || ticketPriorityFilter !== 'all'
                    ? 'Tidak Ada Tiket yang Cocok'
                    : 'Semua Tiket Terselesaikan'}
                </h4>
                <p style={{ margin: '0.25rem 0 0', color: theme.textSecondary, fontSize: '0.76rem' }}>
                  {ticketSearchQuery || ticketsFilter !== 'all' || ticketCategoryFilter !== 'all' || ticketPriorityFilter !== 'all'
                    ? 'Coba sesuaikan kata kunci pencarian atau bersihkan filter di atas.'
                    : 'Tidak ada antrean tiket aktif saat ini.'}
                </p>
              </div>
            ) : (
              <>
                {sortedTickets.map(t => {
                  const statusBg = 
                    t.status === 'open' ? 'rgba(6, 182, 212, 0.15)' :
                    t.status === 'in_progress' ? 'rgba(245, 158, 11, 0.15)' :
                    t.status === 'waiting_user' ? 'rgba(168, 85, 247, 0.15)' :
                    t.status === 'resolved' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(100, 116, 139, 0.15)';
                  const statusColor =
                    t.status === 'open' ? (isDark ? '#22d3ee' : '#155e75') :
                    t.status === 'in_progress' ? (isDark ? '#fbbf24' : '#92400e') :
                    t.status === 'waiting_user' ? (isDark ? '#d8b4fe' : '#7e22ce') :
                    t.status === 'resolved' ? (isDark ? '#34d399' : '#047857') : (isDark ? '#cbd5e1' : '#475569');
                  const statusBorder =
                    t.status === 'open' ? 'rgba(6, 182, 212, 0.35)' :
                    t.status === 'in_progress' ? 'rgba(245, 158, 11, 0.35)' :
                    t.status === 'waiting_user' ? 'rgba(168, 85, 247, 0.35)' :
                    t.status === 'resolved' ? 'rgba(16, 185, 129, 0.35)' : 'rgba(100, 116, 139, 0.35)';
                  const statusLabel =
                    t.status === 'open' ? 'Open (Baru)' :
                    t.status === 'in_progress' ? 'Sedang Diproses' :
                    t.status === 'waiting_user' ? 'Menunggu Merchant' :
                    t.status === 'resolved' ? 'Terselesaikan' :
                    t.status === 'closed' ? 'Ditutup' : String(t.status || 'OPEN').toUpperCase();

                  const storePlan = String(t.store?.plan || '').toLowerCase();
                  const storeDisplayName = resolveTicketStoreTitle(t);
                  const messageCount = resolveTicketMessageCount(t);
                  const msgs = Array.isArray(t.messages) ? t.messages : [];
                  const lastMsg = t.last_msg || (msgs.length > 0 ? msgs[msgs.length - 1] : null);
                  const isUnread = Boolean(t.has_unread || (t.unread_count && t.unread_count > 0));
                  const unreadCount = t.unread_count || 0;
                  const lastSenderName = lastMsg ? (lastMsg.sender_type === 'agent' ? 'CS Support' : getFirstName(getMerchantDisplayName(t, lastMsg.sender))) : '';

                  return (
                    <div
                      key={t.id}
                      onClick={() => handleOpenTicketChat(t)}
                      style={{
                        padding: '1rem',
                        borderRadius: '1.15rem',
                        backgroundColor: isUnread ? (isDark ? 'rgba(6, 182, 212, 0.08)' : 'rgba(6, 182, 212, 0.04)') : theme.surface,
                        border: isUnread
                          ? '1px solid rgba(6, 182, 212, 0.65)'
                          : (t.status === 'open' || t.status === 'waiting_agent') 
                            ? '1px solid rgba(6, 182, 212, 0.45)' 
                            : (t.priority === 'urgent' ? '1px solid rgba(239, 68, 68, 0.4)' : `1px solid ${theme.border}`),
                        boxShadow: isUnread ? '0 4px 18px rgba(6, 182, 212, 0.16)' : theme.cardShadow,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.65rem',
                        cursor: 'pointer',
                        transition: 'transform 0.12s ease, box-shadow 0.12s ease',
                        position: 'relative'
                      }}
                    >
                      {/* Card Header: Ticket Number & Unread Dot on Left | Status Pill on Right (Single Row, Never Wraps) */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
                          {/* Unread Glow Dot Indicator */}
                          {isUnread && (
                            <span 
                              title={unreadCount > 0 ? `${unreadCount} Pesan Baru` : 'Pesan Baru'}
                              style={{ 
                                display: 'inline-block', 
                                width: '7px', 
                                height: '7px', 
                                borderRadius: '50%', 
                                backgroundColor: '#06b6d4',
                                boxShadow: '0 0 8px rgba(6, 182, 212, 0.7)',
                                flexShrink: 0
                              }} 
                            />
                          )}

                          {/* Ticket Number */}
                          <div style={{ 
                            display: 'inline-flex', 
                            alignItems: 'center', 
                            backgroundColor: isDark ? 'rgba(6, 182, 212, 0.12)' : 'rgba(6, 182, 212, 0.08)', 
                            padding: '0.15rem 0.42rem', 
                            borderRadius: '0.35rem', 
                            border: '1px solid rgba(6, 182, 212, 0.22)',
                            flexShrink: 0
                          }}>
                            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: isDark ? '#38bdf8' : '#0369a1', fontFamily: 'monospace', whiteSpace: 'nowrap', letterSpacing: '0.01em' }}>
                              {t.ticket_number || `#TCK-${t.id}`}
                            </span>
                          </div>
                        </div>

                        {/* Status Pill with live indicator dot (Pinned Top-Right, No wrap) */}
                        <span style={{
                          padding: '0.2rem 0.55rem',
                          borderRadius: '999px',
                          fontSize: '0.64rem',
                          fontWeight: 800,
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                          backgroundColor: statusBg,
                          color: statusColor,
                          border: `1px solid ${statusBorder}`,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem'
                        }}>
                          <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: statusColor, flexShrink: 0 }} />
                          {statusLabel}
                        </span>
                      </div>

                      {/* Card Subject & Clean Metadata Row */}
                      <div>
                        <h4 style={{ 
                          margin: '0 0 0.3rem 0', 
                          fontSize: '0.92rem', 
                          fontWeight: isUnread ? 900 : 700, 
                          color: isUnread ? (isDark ? '#38bdf8' : '#0369a1') : theme.textPrimary, 
                          letterSpacing: '-0.01em', 
                          lineHeight: 1.35 
                        }}>
                          {t.subject || 'Pertanyaan Layanan Merchant'}
                        </h4>

                        {/* Streamlined Meta Info (Category, Priority, SLA, CSAT, Time) */}
                        <div style={{ display: 'flex', gap: '0.35rem', marginBottom: '0.45rem', alignItems: 'center', flexWrap: 'wrap', fontSize: '0.66rem' }}>
                          <span style={{ 
                            fontWeight: 700, 
                            padding: '0.12rem 0.38rem', 
                            borderRadius: '4px', 
                            backgroundColor: theme.cardAlt, 
                            color: theme.textSecondary, 
                            border: `1px solid ${theme.border}`,
                            fontSize: '0.62rem'
                          }}>
                            {
                              t.category === 'billing' ? 'Keuangan & Langganan' :
                              t.category === 'technical' ? 'Kendala Teknis & Bug' :
                              t.category === 'catalog_help' ? 'Bantuan Katalog' :
                              t.category === 'account' ? 'Akun & Keamanan' : 'Pertanyaan Umum'
                            }
                          </span>

                          {t.priority && (
                            <span style={{
                              fontSize: '0.62rem',
                              fontWeight: 800,
                              padding: '0.12rem 0.38rem',
                              borderRadius: '4px',
                              backgroundColor: (t.priority === 'urgent' || t.priority === 'high') ? (isDark ? 'rgba(239, 68, 68, 0.2)' : 'rgba(239, 68, 68, 0.12)') : theme.cardAlt,
                              color: (t.priority === 'urgent' || t.priority === 'high') ? (isDark ? '#fca5a5' : '#b91c1c') : theme.textSecondary,
                              border: `1px solid ${(t.priority === 'urgent' || t.priority === 'high') ? 'rgba(239, 68, 68, 0.35)' : theme.border}`,
                              textTransform: 'uppercase'
                            }}>
                              {t.priority}
                            </span>
                          )}

                          <span style={{
                            fontSize: '0.62rem',
                            fontWeight: 700,
                            padding: '0.12rem 0.4rem',
                            borderRadius: '4px',
                            backgroundColor: t.assigned_agent_id ? 'rgba(16, 185, 129, 0.1)' : theme.cardAlt,
                            color: t.assigned_agent_id ? (isDark ? '#34d399' : '#047857') : theme.textMuted,
                            border: `1px solid ${t.assigned_agent_id ? 'rgba(16, 185, 129, 0.25)' : theme.border}`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.22rem'
                          }}>
                            <UserCheck size={10} />
                            <span>{t.assigned_agent?.name || (t.assigned_agent_id ? `Agen #${t.assigned_agent_id}` : 'Belum Ditugaskan')}</span>
                          </span>

                          {/* SLA Breached or Active Countdown Badge with Premium Lucide SVG Icon */}
                          {t.sla_breached ? (
                            <span style={{ 
                              fontSize: '0.62rem', 
                              fontWeight: 800, 
                              padding: '0.12rem 0.42rem', 
                              borderRadius: '4px', 
                              backgroundColor: isDark ? 'rgba(239, 68, 68, 0.18)' : 'rgba(239, 68, 68, 0.12)', 
                              color: isDark ? '#fca5a5' : '#b91c1c', 
                              border: '1px solid rgba(239, 68, 68, 0.35)',
                              whiteSpace: 'nowrap',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.25rem'
                            }}>
                              <AlertTriangle size={11} strokeWidth={2.4} />
                              <span>SLA Lewat</span>
                            </span>
                          ) : (t.status === 'open' && t.sla_due_at) ? (
                            (() => {
                              const diffMin = Math.round((new Date(t.sla_due_at).getTime() - Date.now()) / (1000 * 60));
                              if (diffMin <= 0) {
                                return (
                                  <span style={{ 
                                    fontSize: '0.62rem', 
                                    fontWeight: 800, 
                                    padding: '0.12rem 0.42rem', 
                                    borderRadius: '4px', 
                                    backgroundColor: isDark ? 'rgba(239, 68, 68, 0.18)' : 'rgba(239, 68, 68, 0.12)', 
                                    color: isDark ? '#fca5a5' : '#b91c1c', 
                                    border: '1px solid rgba(239, 68, 68, 0.35)',
                                    whiteSpace: 'nowrap',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.25rem'
                                  }}>
                                    <AlertTriangle size={11} strokeWidth={2.4} />
                                    <span>SLA Lewat</span>
                                  </span>
                                );
                              }
                              const hours = Math.floor(diffMin / 60);
                              const mins = diffMin % 60;
                              const isClose = diffMin < 30;
                              return (
                                <span style={{
                                  fontSize: '0.62rem',
                                  fontWeight: 800,
                                  padding: '0.12rem 0.42rem',
                                  borderRadius: '4px',
                                  backgroundColor: isClose ? (isDark ? 'rgba(245, 158, 11, 0.18)' : 'rgba(245, 158, 11, 0.12)') : (isDark ? 'rgba(16, 185, 129, 0.18)' : 'rgba(16, 185, 129, 0.12)'),
                                  color: isClose ? (isDark ? '#fbbf24' : '#92400e') : (isDark ? '#34d399' : '#047857'),
                                  border: `1px solid ${isClose ? 'rgba(245, 158, 11, 0.35)' : 'rgba(16, 185, 129, 0.35)'}`,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  whiteSpace: 'nowrap'
                                }}>
                                  <Clock size={11} strokeWidth={2.2} />
                                  <span>SLA: {hours > 0 ? `${hours}j ` : ''}{mins}m</span>
                                </span>
                              );
                            })()
                          ) : null}

                          {/* CSAT Rating if present */}
                          {t.rating && (
                            <span style={{ 
                              fontSize: '0.62rem', 
                              fontWeight: 800, 
                              color: isDark ? '#fbbf24' : '#92400e', 
                              display: 'inline-flex', 
                              alignItems: 'center', 
                              gap: '0.15rem' 
                            }}>
                              <Star size={10} fill="#f59e0b" color="#f59e0b" />
                              <span>{t.rating}/5</span>
                            </span>
                          )}
                        </div>

                        {/* Snippet message */}
                        {lastMsg ? (
                          <p style={{
                            margin: 0,
                            fontSize: '0.76rem',
                            color: isUnread ? theme.textPrimary : theme.textSecondary,
                            fontWeight: isUnread ? 600 : 400,
                            lineHeight: 1.45,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical'
                          }}>
                            <strong style={{ color: lastMsg.sender_type === 'user' ? '#06b6d4' : 'var(--primary)' }}>
                              {lastSenderName}:
                            </strong>{' '}
                            {lastMsg.message || (lastMsg.attachments?.length ? `[${lastMsg.attachments.length} Lampiran Bukti]` : '')}
                          </p>
                        ) : (t.messages && t.messages.length > 0 && (
                          <p style={{
                            margin: 0,
                            fontSize: '0.76rem',
                            color: theme.textSecondary,
                            lineHeight: 1.45,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical'
                          }}>
                            {t.messages[0]?.message}
                          </p>
                        ))}
                      </div>

                      {/* Card Footer: Merchant Identity & Plan Badge on Left | Time & Messages Count on Right */}
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        paddingTop: '0.55rem',
                        borderTop: `1px solid ${theme.border}`,
                        marginTop: '0.15rem'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0, flex: 1, marginRight: '0.5rem' }}>
                          <Store size={13} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                          <span style={{
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            color: theme.textPrimary,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}>
                            {storeDisplayName}
                          </span>

                          {/* Store Tier Badge (Contextually placed next to Store Name) */}
                          {storePlan === 'enterprise' && (
                            <span style={{
                              fontSize: '0.56rem',
                              fontWeight: 800,
                              padding: '0.08rem 0.38rem',
                              borderRadius: '4px',
                              background: 'linear-gradient(135deg, #a855f7 0%, #7c3aed 100%)',
                              color: '#ffffff',
                              letterSpacing: '0.03em',
                              boxShadow: '0 1px 3px rgba(124, 58, 237, 0.3)',
                              flexShrink: 0
                            }}>
                              ENTERPRISE
                            </span>
                          )}
                          {storePlan === 'pro' && (
                            <span style={{
                              fontSize: '0.56rem',
                              fontWeight: 800,
                              padding: '0.08rem 0.38rem',
                              borderRadius: '4px',
                              background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                              color: '#ffffff',
                              letterSpacing: '0.04em',
                              boxShadow: '0 1px 3px rgba(217, 119, 6, 0.35)',
                              flexShrink: 0
                            }}>
                              PRO
                            </span>
                          )}
                          {(!storePlan || storePlan === 'free' || storePlan === 'starter') && (
                            <span style={{
                              fontSize: '0.56rem',
                              fontWeight: 700,
                              padding: '0.08rem 0.38rem',
                              borderRadius: '4px',
                              backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(100, 116, 139, 0.12)',
                              color: isDark ? '#94a3b8' : '#475569',
                              border: `1px solid ${theme.border}`,
                              letterSpacing: '0.03em',
                              flexShrink: 0
                            }}>
                              FREE
                            </span>
                          )}
                        </div>

                        <div style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          flexShrink: 0
                        }}>
                          {/* Timestamp with Clock Icon */}
                          <span style={{
                            fontSize: '0.64rem',
                            color: isUnread ? (isDark ? '#38bdf8' : '#0369a1') : theme.textMuted,
                            fontWeight: isUnread ? 700 : 500,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.22rem',
                            whiteSpace: 'nowrap'
                          }}>
                            <Clock size={11} strokeWidth={2} style={{ opacity: 0.85 }} />
                            {formatSupportDateTime(t.last_message_at || t.created_at)}
                          </span>

                          <div style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            padding: '0.2rem 0.5rem',
                            borderRadius: '0.5rem',
                            backgroundColor: isDark ? 'rgba(6, 182, 212, 0.12)' : 'rgba(6, 182, 212, 0.08)',
                            border: '1px solid rgba(6, 182, 212, 0.25)',
                            color: isDark ? '#22d3ee' : '#0e7490',
                            fontSize: '0.68rem',
                            fontWeight: 800
                          }}>
                            <MessageSquare size={11} />
                            <span>{messageCount} Pesan</span>
                            <ChevronRight size={11} />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Enterprise Comprehensive Data Table Pagination Bar */}
                {ticketsPagination.total_items > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.75rem',
                      padding: '0.85rem 1.15rem',
                      borderRadius: '0.95rem',
                      backgroundColor: theme.surface,
                      border: `1px solid ${theme.border}`,
                      boxShadow: theme.cardShadow,
                      marginTop: '0.45rem',
                      marginBottom: '1.25rem'
                    }}
                  >
                    {/* Left: Rows Per Page Selector & Record Count Summary */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <span style={{ fontSize: '0.74rem', color: theme.textMuted, fontWeight: 600 }}>Tampilkan:</span>
                        <DesktopCustomSelect
                          value={String(ticketsPagination.limit)}
                          onChange={(val) => {
                            const newLimit = parseInt(val, 10) || 20;
                            fetchTickets(1, false, newLimit);
                          }}
                          options={[10, 20, 50, 100].map(sz => ({ value: String(sz), label: String(sz) }))}
                          direction="up"
                          triggerStyle={{
                            minHeight: '30px',
                            padding: '0.22rem 0.55rem',
                            fontSize: '0.74rem',
                            color: theme.textPrimary,
                          }}
                          ariaLabel="Jumlah tiket per halaman"
                        />
                        <span style={{ fontSize: '0.74rem', color: theme.textMuted }}>tiket/hal</span>
                      </div>

                      <div style={{ width: '1px', height: '18px', backgroundColor: theme.border }} />

                      <span style={{ fontSize: '0.74rem', color: theme.textSecondary, fontWeight: 600 }}>
                        Menampilkan{' '}
                        <strong style={{ color: theme.textPrimary }}>
                          {ticketsPagination.total_items === 0 ? 0 : (ticketsPagination.page - 1) * ticketsPagination.limit + 1}
                        </strong>
                        {' '}&ndash;{' '}
                        <strong style={{ color: theme.textPrimary }}>
                          {Math.min(ticketsPagination.page * ticketsPagination.limit, ticketsPagination.total_items)}
                        </strong>
                        {' '}dari{' '}
                        <strong style={{ color: theme.textPrimary }}>{ticketsPagination.total_items}</strong> tiket
                      </span>
                    </div>

                    {/* Right: Page Navigation Buttons with Numbers and Quick Jump */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      {/* First Page */}
                      <button
                        type="button"
                        title="Halaman Pertama"
                        disabled={ticketsPagination.page <= 1}
                        onClick={() => fetchTickets(1, false, ticketsPagination.limit)}
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '0.5rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: theme.surface,
                          color: ticketsPagination.page <= 1 ? theme.textMuted : theme.textPrimary,
                          cursor: ticketsPagination.page <= 1 ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: ticketsPagination.page <= 1 ? 0.4 : 1
                        }}
                      >
                        <ChevronsLeft size={15} />
                      </button>

                      {/* Prev Page */}
                      <button
                        type="button"
                        title="Halaman Sebelumnya"
                        disabled={ticketsPagination.page <= 1}
                        onClick={() => fetchTickets(ticketsPagination.page - 1, false, ticketsPagination.limit)}
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '0.5rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: theme.surface,
                          color: ticketsPagination.page <= 1 ? theme.textMuted : theme.textPrimary,
                          cursor: ticketsPagination.page <= 1 ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: ticketsPagination.page <= 1 ? 0.4 : 1
                        }}
                      >
                        <ChevronLeft size={15} />
                      </button>

                      {/* Numbered Page Buttons with Ellipsis */}
                      {(() => {
                        const totalP = Math.max(1, ticketsPagination.total_pages || 1);
                        const curP = ticketsPagination.page;
                        const pages: (number | string)[] = [];

                        if (totalP <= 7) {
                          for (let i = 1; i <= totalP; i++) pages.push(i);
                        } else {
                          pages.push(1);
                          if (curP > 3) pages.push('...');
                          const start = Math.max(2, curP - 1);
                          const end = Math.min(totalP - 1, curP + 1);
                          for (let i = start; i <= end; i++) pages.push(i);
                          if (curP < totalP - 2) pages.push('...');
                          pages.push(totalP);
                        }

                        return pages.map((p, idx) => {
                          if (p === '...') {
                            return (
                              <span key={`dots-${idx}`} style={{ padding: '0 0.25rem', color: theme.textMuted, fontSize: '0.78rem' }}>
                                &hellip;
                              </span>
                            );
                          }
                          const pageNum = p as number;
                          const isAct = pageNum === curP;
                          return (
                            <button
                              key={`p-${pageNum}`}
                              type="button"
                              onClick={() => fetchTickets(pageNum, false, ticketsPagination.limit)}
                              style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '0.5rem',
                                border: isAct ? '1.5px solid var(--primary)' : `1px solid ${theme.border}`,
                                backgroundColor: isAct ? 'var(--primary)' : theme.surface,
                                color: isAct ? '#ffffff' : theme.textPrimary,
                                fontSize: '0.76rem',
                                fontWeight: isAct ? 800 : 600,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                transition: 'all 0.15s ease'
                              }}
                            >
                              {pageNum}
                            </button>
                          );
                        });
                      })()}

                      {/* Next Page */}
                      <button
                        type="button"
                        title="Halaman Selanjutnya"
                        disabled={ticketsPagination.page >= ticketsPagination.total_pages}
                        onClick={() => fetchTickets(ticketsPagination.page + 1, false, ticketsPagination.limit)}
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '0.5rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: theme.surface,
                          color: ticketsPagination.page >= ticketsPagination.total_pages ? theme.textMuted : theme.textPrimary,
                          cursor: ticketsPagination.page >= ticketsPagination.total_pages ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: ticketsPagination.page >= ticketsPagination.total_pages ? 0.4 : 1
                        }}
                      >
                        <ChevronRight size={15} />
                      </button>

                      {/* Last Page */}
                      <button
                        type="button"
                        title="Halaman Terakhir"
                        disabled={ticketsPagination.page >= ticketsPagination.total_pages}
                        onClick={() => fetchTickets(ticketsPagination.total_pages, false, ticketsPagination.limit)}
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '0.5rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: theme.surface,
                          color: ticketsPagination.page >= ticketsPagination.total_pages ? theme.textMuted : theme.textPrimary,
                          cursor: ticketsPagination.page >= ticketsPagination.total_pages ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: ticketsPagination.page >= ticketsPagination.total_pages ? 0.4 : 1
                        }}
                      >
                        <ChevronsRight size={15} />
                      </button>

                      {/* Quick Jump Input */}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const p = parseInt(ticketsJumpPage, 10);
                          if (!isNaN(p) && p >= 1 && p <= (ticketsPagination.total_pages || 1)) {
                            fetchTickets(p, false, ticketsPagination.limit);
                            setTicketsJumpPage('');
                          }
                        }}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginLeft: '0.4rem' }}
                      >
                        <input
                          type="number"
                          min={1}
                          max={ticketsPagination.total_pages || 1}
                          placeholder="Hal"
                          value={ticketsJumpPage}
                          onChange={(e) => setTicketsJumpPage(e.target.value)}
                          style={{
                            width: '48px',
                            height: '32px',
                            padding: '0 0.35rem',
                            borderRadius: '0.45rem',
                            border: `1px solid ${theme.border}`,
                            backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#ffffff',
                            color: theme.textPrimary,
                            fontSize: '0.74rem',
                            textAlign: 'center',
                            outline: 'none'
                          }}
                        />
                        <button
                          type="submit"
                          disabled={!ticketsJumpPage}
                          style={{
                            height: '32px',
                            padding: '0 0.65rem',
                            borderRadius: '0.45rem',
                            border: `1px solid ${theme.border}`,
                            backgroundColor: theme.surface,
                            color: !ticketsJumpPage ? theme.textMuted : theme.textPrimary,
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            cursor: !ticketsJumpPage ? 'not-allowed' : 'pointer',
                            opacity: !ticketsJumpPage ? 0.5 : 1
                          }}
                        >
                          Lompat
                        </button>
                      </form>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
        </ErrorBoundary>}
    </>
  );
};
