import { ErrorBoundary } from '../ErrorBoundary';
import { AlertTriangle, Store, User, UserCheck, UserPlus, Star, Clock, CheckCircle2, Lock, RefreshCw, Bot, Paperclip, FileText, Image as ImageIcon, ShieldCheck, Eye, Download, ChevronDown, Zap, Send, Search, Filter, Tag, AlertCircle, X, MessageSquare, ChevronRight } from 'lucide-react';
import { formatSupportDateTime, getStoreDisplayName, getStorePlanBadge, getUserRequesterName } from './platformPortalHelpers';
import React from 'react';
import { SafeImage } from '../SafeImage';
import { MobileCustomSelect } from '../MobileCustomSelect';
import { resolveTicketStoreTitle, resolveTicketMessageCount } from '../../../../shared/support/supportHelpers';
import { formatTicketPriorityLabel, formatTicketCategoryLabel } from '../../../../shared/admin/humanLabels';

export interface MobilePlatformSupportViewProps {
  ctx: Record<string, any>;
}

export const MobilePlatformSupportView: React.FC<MobilePlatformSupportViewProps> = ({ ctx }) => {
  const {
    actionLoading,
    activeMobileTriageFilter,
    activePresences,
    activeView,
    assigningTicketId,
    canAccessSupport,
    canReplySupport,
    currentUser,
    fetchCannedTemplates,
    getTicketStatusMeta,
    handleAdminReply,
    handleAssignTicket,
    handleDownloadDocument,
    handleLoadMoreTickets,
    handleMobileTriageFilterChange,
    handleOpenTicketChat,
    handleUpdateTicketStatus,
    handleUploadTicketAttachment,
    isDark,
    isInternalNote,
    isUploadingTicketAttachment,
    messagesEndRef,
    mobileTicketCategoryOptions,
    mobileTicketPriorityOptions,
    mobileTicketTextareaRef,
    mobileTriageStatusOptions,
    openDocumentPreview,
    replyText,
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
    ticketsLoading,
    ticketsLoadingMore,
    ticketsMetrics,
    ticketsPagination,
  } = ctx;

  return (
    <>
{activeView === 'support' && canAccessSupport && (
        <ErrorBoundary sectionName="Helpdesk Tiket">
        {selectedTicket ? (
          /* ----------------------------------------------------------------------- */
          /* 4A. TICKET CONVERSATION CHAT ROOM (DETAIL THREAD PERCAKAPAN)             */
          /* ----------------------------------------------------------------------- */
          <div key={`portal-mobile-ticket-detail-${selectedTicket.id}`} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', paddingTop: '0.25rem', paddingBottom: 0 }}>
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
                      ? 'linear-gradient(135deg, #b45309 0%, #92400e 100%)'
                      : ['PRO', 'PRO_STARTER'].includes(getStorePlanBadge(selectedTicket))
                        ? 'linear-gradient(135deg, #0369a1 0%, #075985 100%)'
                        : (isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(100, 116, 139, 0.15)'),
                    color: ['ENTERPRISE', 'PRO_BUSINESS', 'PRO', 'PRO_STARTER'].includes(getStorePlanBadge(selectedTicket)) ? '#ffffff' : (isDark ? '#cbd5e1' : '#334155'),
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
                        selectedTicket.category === 'catalog_help' ? 'Bantuan Katalog & Produk' :
                          selectedTicket.category === 'account' ? 'Akun & Keamanan' :
                            (selectedTicket.category === 'compliance' || selectedTicket.category === 'appeal') ? 'Banding & Kepatuhan' :
                              formatTicketCategoryLabel(selectedTicket.category)
                  }
                </span>

                <span style={{
                  fontSize: '0.65rem',
                  fontWeight: 800,
                  padding: '0.2rem 0.55rem',
                  borderRadius: '0.5rem',
                  backgroundColor: selectedTicket.priority === 'urgent' || selectedTicket.priority === 'high' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(6, 182, 212, 0.12)',
                  color: selectedTicket.priority === 'urgent' || selectedTicket.priority === 'high' ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#22d3ee' : '#0e7490'),
                  border: `1px solid ${selectedTicket.priority === 'urgent' || selectedTicket.priority === 'high' ? 'rgba(239, 68, 68, 0.3)' : 'rgba(6, 182, 212, 0.25)'}`
                }}>
                  Urgensi: {formatTicketPriorityLabel(selectedTicket.priority)}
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
                        minHeight: '44px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.2rem 0.65rem',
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

                {/* Agent Ownership Badge & Claim/Release Button */}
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
                          padding: '0.22rem 0.55rem',
                          borderRadius: '0.5rem',
                          backgroundColor: assignedId ? 'rgba(16, 185, 129, 0.12)' : theme.surface,
                          color: assignedId ? (isDark ? '#34d399' : '#047857') : theme.textMuted,
                          border: `1px solid ${assignedId ? 'rgba(16, 185, 129, 0.3)' : theme.border}`,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.28rem',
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
                            minHeight: '44px',
                            padding: '0.35rem 0.75rem',
                            borderRadius: '0.55rem',
                            fontSize: '0.7rem',
                            fontWeight: 800,
                            border: `1px solid ${isAssignedToMe ? 'rgba(239, 68, 68, 0.35)' : 'rgba(59, 130, 246, 0.4)'}`,
                            backgroundColor: isAssignedToMe ? 'rgba(239, 68, 68, 0.12)' : 'rgba(59, 130, 246, 0.15)',
                            color: isAssignedToMe ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#93c5fd' : '#1d4ed8'),
                            cursor: assigningTicketId === Number(selectedTicket.id) ? 'wait' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                          }}
                        >
                          <UserPlus size={12} />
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
                      <Star size={13} fill={isDark ? '#fbbf24' : '#92400e'} color={isDark ? '#fbbf24' : '#92400e'} /> Ulasan Kepuasan Merchant (CSAT)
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
                  color: selectedTicket.sla_breached ? (isDark ? '#fca5a5' : '#b91c1c') : (selectedTicket.first_response_at ? (isDark ? '#34d399' : '#047857') : (isDark ? '#38bdf8' : '#0369a1'))
                }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Clock size={12} /> Target Respon Pertama:
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                    {selectedTicket.sla_breached ? 'Melewati SLA' : (selectedTicket.first_response_at ? <><CheckCircle2 size={12} /> Terpenuhi Tepat Waktu</> : 'Sedang Berjalan')}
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
                        minHeight: '44px',
                        padding: '0.35rem 0.75rem',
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
                        minHeight: '44px',
                        padding: '0.35rem 0.75rem',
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
                      minHeight: '44px',
                      padding: '0.25rem 0.75rem',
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
                  <RefreshCw size={22} className="animate-spin" style={{ margin: '0 auto 0.5rem', display: 'block', color: isDark ? '#22d3ee' : '#0e7490' }} />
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
                              color: isDark ? '#38bdf8' : '#0284c7',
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
                                  <Bot size={14} color={isDark ? '#38bdf8' : '#0284c7'} />
                                  <strong style={{ fontSize: '0.74rem', color: isDark ? '#38bdf8' : '#0284c7', fontWeight: 800 }}>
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
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem' }}>
                              <span style={{ fontSize: '0.7rem', fontWeight: 800, color: isDark ? '#fbbf24' : '#92400e', display: 'flex', alignItems: 'center', gap: '0.3rem', flex: '1 1 auto', minWidth: 0 }}>
                                <Lock size={12} style={{ flexShrink: 0 }} /> CATATAN INTERNAL CS (Hanya Terlihat Oleh Tim Admin)
                              </span>
                              <span style={{ fontSize: '0.62rem', color: theme.textMuted, fontWeight: 600, whiteSpace: 'nowrap', flexShrink: 0 }}>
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
                                        <span style={{ maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 700 }}>{att.file_name || 'Lampiran'}</span>
                                        <button type="button" onClick={(e) => { e.stopPropagation(); openDocumentPreview(att); }} style={{ minHeight: '44px', padding: '0.2rem 0.6rem', borderRadius: '0.35rem', border: 'none', backgroundColor: '#0369a1', color: '#ffffff', fontSize: '0.68rem', fontWeight: 700, cursor: 'pointer' }}>Preview</button>
                                        <button type="button" onClick={(e) => handleDownloadDocument(att, e)} style={{ minHeight: '44px', padding: '0.2rem 0.6rem', borderRadius: '0.35rem', border: `1px solid ${theme.border}`, backgroundColor: 'transparent', color: theme.textPrimary, fontSize: '0.68rem', fontWeight: 600, cursor: 'pointer' }}>Unduh</button>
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
                                    <ShieldCheck size={13} color={isDark ? '#22d3ee' : '#0e7490'} />
                                  ) : (
                                    <Store size={13} color={isDark ? '#38bdf8' : '#0284c7'} />
                                  )}
                                  <strong style={{ fontSize: '0.74rem', color: isAgent ? (isDark ? '#22d3ee' : '#0e7490') : (isDark ? '#38bdf8' : '#0369a1'), fontWeight: 800 }}>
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
                                                <ImageIcon size={18} color={isDark ? '#38bdf8' : '#0284c7'} />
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
                                                minHeight: '44px',
                                                padding: '0.38rem 0.5rem',
                                                borderRadius: '0.45rem',
                                                backgroundColor: '#0369a1',
                                                color: '#ffffff',
                                                border: 'none',
                                                fontSize: '0.72rem',
                                                fontWeight: 700,
                                                cursor: 'pointer',
                                                boxShadow: '0 2px 8px rgba(3, 105, 161, 0.25)'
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
                                                minHeight: '44px',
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

            {/* 3. Sleek Executive Bottom Reply Composer (Flush to Bottom) */}
            {selectedTicket.status === 'closed' ? (
              <div style={{
                position: 'fixed',
                bottom: 0,
                left: 0,
                right: 0,
                padding: '0.85rem 1rem calc(0.85rem + env(safe-area-inset-bottom, 0px)) 1rem',
                backgroundColor: isDark ? 'rgba(15, 23, 42, 0.96)' : 'rgba(255, 255, 255, 0.97)',
                backdropFilter: 'blur(24px)',
                WebkitBackdropFilter: 'blur(24px)',
                borderTop: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)'}`,
                zIndex: 9990,
                boxShadow: isDark ? '0 -8px 30px rgba(0,0,0,0.5)' : '0 -6px 20px rgba(0,0,0,0.06)',
                textAlign: 'center'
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
                position: 'fixed',
                bottom: 0,
                left: 0,
                right: 0,
                padding: '0.65rem 0.85rem calc(0.65rem + env(safe-area-inset-bottom, 0px)) 0.85rem',
                backgroundColor: isDark ? 'rgba(15, 23, 42, 0.96)' : 'rgba(255, 255, 255, 0.97)',
                backdropFilter: 'blur(24px)',
                WebkitBackdropFilter: 'blur(24px)',
                borderTop: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)'}`,
                zIndex: 9990,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.55rem',
                boxShadow: isDark ? '0 -8px 30px rgba(0,0,0,0.5)' : '0 -6px 20px rgba(0,0,0,0.06)',
                boxSizing: 'border-box'
              }}>
                {!canReplySupport ? (
                  <div style={{
                    padding: '0.75rem 1rem',
                    borderRadius: '0.75rem',
                    backgroundColor: isDark ? 'rgba(15, 23, 42, 0.8)' : '#f8fafc',
                    border: `1.5px dashed ${isDark ? 'rgba(255, 255, 255, 0.15)' : '#cbd5e1'}`,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.6rem',
                    color: isDark ? '#94a3b8' : '#475569'
                  }}>
                    <Lock size={16} style={{ flexShrink: 0, color: isDark ? '#fbbf24' : '#92400e' }} />
                    <span style={{ fontSize: '0.8rem', fontWeight: 500 }}>
                      Mode Hanya Baca: Akun Anda memiliki izin melihat riwayat tiket (<code style={{ fontSize: '0.75rem' }}>support:tickets:read</code>), namun tidak memiliki wewenang membalas tiket (<code style={{ fontSize: '0.75rem' }}>support:tickets:reply</code>).
                    </span>
                  </div>
                ) : (
                  <>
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
                          minHeight: '44px',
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
                          minHeight: '44px',
                          padding: '0.45rem 0.5rem',
                          borderRadius: '0.5rem',
                          fontSize: '0.74rem',
                          fontWeight: isInternalNote ? 800 : 600,
                          backgroundColor: isInternalNote ? (isDark ? 'rgba(245, 158, 11, 0.2)' : 'rgba(245, 158, 11, 0.15)') : 'transparent',
                          color: isInternalNote ? (isDark ? '#fbbf24' : '#92400e') : theme.textSecondary,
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
                        {ticketReplyAttachments.map((att: any, idx: any) => (
                          <div key={idx} style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            paddingLeft: '0.25rem',
                            borderRadius: '0.6rem',
                            border: `1px solid ${theme.borderStrong}`,
                            flexShrink: 0,
                            backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#f8fafc'
                          }}>
                            <div style={{
                              width: '34px',
                              height: '34px',
                              borderRadius: '0.45rem',
                              overflow: 'hidden',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: (att.file_type === 'application/pdf' || att.file_name?.toLowerCase().endsWith('.pdf')) ? 'rgba(239,68,68,0.1)' : 'transparent'
                            }}>
                              {(att.file_type === 'application/pdf' || att.file_name?.toLowerCase().endsWith('.pdf')) ? (
                                <FileText size={18} color="#ef4444" />
                              ) : (
                                <SafeImage
                                  src={att.file_url}
                                  alt="Attachment"
                                  compact
                                  isDark={isDark}
                                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                />
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => setTicketReplyAttachments((prev: any) => prev.filter((_: any, i: any) => i !== idx))}
                              style={{
                                minWidth: '44px',
                                minHeight: '44px',
                                borderRadius: '0.5rem',
                                backgroundColor: 'transparent',
                                color: isDark ? '#fca5a5' : '#b91c1c',
                                border: 'none',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                padding: 0
                              }}
                              aria-label="Hapus lampiran"
                            >
                              <X size={14} strokeWidth={2.5} />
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
                              minHeight: '44px',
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
                          minHeight: '44px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0 0.65rem',
                          borderRadius: '999px',
                          backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(3, 105, 161, 0.08)',
                          color: isDark ? '#38bdf8' : '#0369a1',
                          border: `1.5px solid ${isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(3, 105, 161, 0.22)'}`,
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
                        aria-label="Lampirkan berkas atau gambar"
                        disabled={isUploadingTicketAttachment || ticketReplyAttachments.length >= 5}
                        onClick={() => document.getElementById('admin-ticket-reply-file')?.click()}
                        style={{
                          width: '44px',
                          height: '44px',
                          borderRadius: '0.55rem',
                          backgroundColor: 'transparent',
                          border: 'none',
                          color: isDark ? '#94a3b8' : '#475569',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          flexShrink: 0,
                          padding: 0
                        }}
                        title="Lampirkan Gambar"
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
                        aria-label={isInternalNote ? 'Simpan catatan internal' : 'Kirim balasan'}
                        disabled={(!replyText.trim() && ticketReplyAttachments.length === 0) || actionLoading}
                        onClick={() => handleAdminReply(false)}
                        style={{
                          width: '44px',
                          height: '44px',
                          borderRadius: '50%',
                          backgroundColor: isInternalNote ? '#b45309' : '#0369a1',
                          color: '#ffffff',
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
                  </>
                )}
              </div>
            )}
          </div>
        ) : (
          /* ----------------------------------------------------------------------- */
          /* 4B. SUPPORT TICKETS QUEUE                                               */
          /* ----------------------------------------------------------------------- */
          <div key="portal-mobile-ticket-list" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {/* 1. Instant Search Bar */}
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={15} style={{ position: 'absolute', left: '0.9rem', color: isDark ? '#94a3b8' : '#64748b', pointerEvents: 'none' }} />
              <input
                type="text"
                className={`search-input ${isDark ? 'dark-input' : 'light-input'}`}
                value={ticketSearchQuery}
                onChange={(e) => setTicketSearchQuery(e.target.value)}
                placeholder="Cari No Tiket (#TCK), Toko, Subjek, Email..."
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
              {ticketSearchQuery && (
                <button
                  type="button"
                  onClick={() => setTicketSearchQuery('')}
                  style={{
                    position: 'absolute',
                    right: '0.15rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    minWidth: '44px',
                    minHeight: '44px',
                    background: 'none',
                    border: 'none',
                    color: isDark ? '#94a3b8' : '#475569',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    padding: 0,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                  aria-label="Hapus pencarian"
                >
                  <X size={14} strokeWidth={2.2} />
                </button>
              )}
            </div>

            {/* 2. Unified Support Filter Controls (Mobile Native with count > 0) */}
            <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: '145px' }}>
                <MobileCustomSelect
                  value={activeMobileTriageFilter}
                  onChange={handleMobileTriageFilterChange}
                  options={mobileTriageStatusOptions}
                  title="Status Tiket Bantuan"
                  subtitle="Filter antrean pengerjaan tiket aktif"
                  placeholder="Semua Status Tiket"
                  icon={<Filter size={13} />}
                  triggerStyle={{
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    color: theme.textPrimary
                  }}
                />
              </div>

              <div style={{ flex: 1, minWidth: '145px' }}>
                <MobileCustomSelect
                  value={ticketCategoryFilter}
                  onChange={(val) => setTicketCategoryFilter(val)}
                  options={mobileTicketCategoryOptions}
                  title="Kategori Tiket Bantuan"
                  subtitle="Filter kategori tiket bantuan aktif"
                  placeholder="Semua Kategori"
                  icon={<Tag size={13} />}
                  triggerStyle={{
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    color: theme.textPrimary
                  }}
                />
              </div>

              <div style={{ flex: 1, minWidth: '135px' }}>
                <MobileCustomSelect
                  value={ticketPriorityFilter}
                  onChange={(val) => setTicketPriorityFilter(val)}
                  options={mobileTicketPriorityOptions}
                  title="Prioritas Tiket"
                  subtitle="Filter tingkat urgensi tiket aktif"
                  placeholder="Semua Prioritas"
                  icon={<AlertCircle size={13} />}
                  triggerStyle={{
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    color: theme.textPrimary
                  }}
                />
              </div>

              {/* SLA Filter Toggle */}
              <button
                type="button"
                onClick={() => setTicketSlaFilter((prev: string) => prev === 'breached' ? 'all' : 'breached')}
                style={{
                  minHeight: '44px',
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.75rem',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  backgroundColor: ticketSlaFilter === 'breached' ? 'rgba(239, 68, 68, 0.15)' : theme.surface,
                  color: ticketSlaFilter === 'breached' ? (isDark ? '#fca5a5' : '#b91c1c') : theme.textSecondary,
                  border: `1.5px solid ${ticketSlaFilter === 'breached' ? '#ef4444' : theme.border}`,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  whiteSpace: 'nowrap'
                }}
              >
                <Clock size={13} />
                <span>SLA Lewat</span>
                {(ticketsMetrics?.sla_breached ?? 0) > 0 && (
                  <span style={{
                    fontSize: '0.62rem',
                    padding: '0.05rem 0.35rem',
                    borderRadius: '999px',
                    backgroundColor: ticketSlaFilter === 'breached' ? '#dc2626' : 'rgba(239, 68, 68, 0.2)',
                    color: ticketSlaFilter === 'breached' ? '#ffffff' : (isDark ? '#fca5a5' : '#b91c1c'),
                    fontWeight: 800
                  }}>
                    {ticketsMetrics.sla_breached}
                  </span>
                )}
              </button>

              {/* Agent Ownership Quick Filters */}
              <button
                type="button"
                onClick={() => setTicketAssignedFilter((prev: any) => prev === 'me' ? 'all' : 'me')}
                style={{
                  minHeight: '44px',
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.75rem',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  backgroundColor: ticketAssignedFilter === 'me' ? 'rgba(59, 130, 246, 0.16)' : theme.surface,
                  color: ticketAssignedFilter === 'me' ? (isDark ? '#93c5fd' : '#1d4ed8') : theme.textSecondary,
                  border: `1.5px solid ${ticketAssignedFilter === 'me' ? '#3b82f6' : theme.border}`,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  whiteSpace: 'nowrap'
                }}
              >
                <UserCheck size={13} />
                <span>Tiket Saya</span>
              </button>
              <button
                type="button"
                onClick={() => setTicketAssignedFilter((prev: any) => prev === 'unassigned' ? 'all' : 'unassigned')}
                style={{
                  minHeight: '44px',
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.75rem',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  backgroundColor: ticketAssignedFilter === 'unassigned' ? 'rgba(245, 158, 11, 0.16)' : theme.surface,
                  color: ticketAssignedFilter === 'unassigned' ? (isDark ? '#fbbf24' : '#92400e') : theme.textSecondary,
                  border: `1.5px solid ${ticketAssignedFilter === 'unassigned' ? '#f59e0b' : theme.border}`,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  whiteSpace: 'nowrap'
                }}
              >
                <UserPlus size={13} />
                <span>Belum Ditugaskan</span>
              </button>

              {/* Resolved Ticket Time Range Filter */}
              {ticketsFilter === 'resolved' && (
                <div style={{ display: 'inline-flex', gap: '0.35rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  {(['30d', '90d', 'all'] as const).map(tr => (
                    <button
                      key={tr}
                      type="button"
                      onClick={() => setResolvedTimeRangeFilter(tr)}
                      style={{
                        minHeight: '44px',
                        minWidth: '44px',
                        padding: '0.35rem 0.65rem',
                        borderRadius: '0.7rem',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        backgroundColor: resolvedTimeRangeFilter === tr ? 'rgba(16, 185, 129, 0.16)' : theme.surface,
                        color: resolvedTimeRangeFilter === tr ? (isDark ? '#34d399' : '#047857') : theme.textSecondary,
                        border: `1.5px solid ${resolvedTimeRangeFilter === tr ? '#10b981' : theme.border}`,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {tr === '30d' ? '30 Hari' : tr === '90d' ? '90 Hari' : 'Semua Riwayat'}
                    </button>
                  ))}
                </div>
              )}

              {/* Reset Filters (if active) */}
              {(activeMobileTriageFilter !== 'all' || ticketCategoryFilter !== 'all' || ticketPriorityFilter !== 'all' || ticketSlaFilter !== 'all' || ticketAssignedFilter !== 'all' || ticketSearchQuery.trim()) && (
                <button
                  type="button"
                  onClick={() => {
                    handleMobileTriageFilterChange('all');
                    setTicketCategoryFilter('all');
                    setTicketPriorityFilter('all');
                    setTicketSlaFilter('all');
                    setTicketAssignedFilter('all');
                    setTicketSearchQuery('');
                  }}
                  style={{
                    minHeight: '44px',
                    padding: '0.3rem 0.75rem',
                    borderRadius: '999px',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    backgroundColor: theme.cardAlt,
                    color: theme.textSecondary,
                    border: `1px solid ${theme.border}`,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.25rem',
                    whiteSpace: 'nowrap'
                  }}
                >
                  <X size={12} />
                  <span>Reset Filter</span>
                </button>
              )}
            </div>

            {/* Tickets Feed List */}
            {ticketsLoading && tickets.length === 0 ? (
              <div style={{
                padding: '2.5rem 1rem',
                textAlign: 'center',
                backgroundColor: theme.surface,
                borderRadius: '1.15rem',
                border: `1px solid ${theme.border}`,
                boxShadow: theme.cardShadow
              }}>
                <RefreshCw size={28} color="var(--primary)" className="animate-spin" style={{ margin: '0 auto 0.65rem' }} />
                <div style={{ color: theme.textSecondary, fontSize: '0.82rem', fontWeight: 700 }}>
                  Memuat daftar tiket bantuan...
                </div>
              </div>
            ) : tickets.length === 0 ? (
              <div style={{
                padding: '2.5rem 1rem',
                textAlign: 'center',
                backgroundColor: theme.surface,
                borderRadius: '1.15rem',
                border: `1px solid ${theme.border}`,
                boxShadow: theme.cardShadow
              }}>
                <MessageSquare size={36} color="var(--primary)" style={{ margin: '0 auto 0.65rem' }} />
                <h4 style={{ margin: 0, color: theme.textPrimary, fontSize: '0.92rem', fontWeight: 800 }}>Tidak Ada Tiket</h4>
                <p style={{ margin: '0.25rem 0 0', color: theme.textSecondary, fontSize: '0.76rem' }}>
                  Tidak ada tiket bantuan yang cocok dengan filter saat ini.
                </p>
              </div>
            ) : (
              tickets.map((t: any) => {
                const isUnread = t.status === 'open' || t.status === 'waiting_agent';
                const statusMeta = getTicketStatusMeta(t.status);
                const storeDisplayName = resolveTicketStoreTitle(t);
                const storePlan = t.store_plan || t.store?.plan || '';
                const msgs = Array.isArray(t.messages) ? t.messages : [];
                const lastMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;
                const messageCount = resolveTicketMessageCount(t);
                const lastSenderName = lastMsg
                  ? (lastMsg.sender_type === 'system'
                    ? 'Sistem Catavor'
                    : lastMsg.sender_type === 'user'
                      ? (lastMsg.sender_name || 'Merchant')
                      : (lastMsg.sender_name || 'CS Agent'))
                  : '';

                return (
                  <div
                    key={t.id}
                    onClick={() => handleOpenTicketChat(t)}
                    style={{
                      padding: '0.95rem 1rem',
                      borderRadius: '1.15rem',
                      backgroundColor: theme.surface,
                      border: isUnread ? `1.5px solid ${statusMeta.color}` : `1px solid ${theme.border}`,
                      boxShadow: theme.cardShadow,
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.65rem',
                      transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                      position: 'relative'
                    }}
                  >
                    {/* Header Row: Ticket Number & Status Badge */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
                        {isUnread && (
                          <span style={{
                            width: '7px',
                            height: '7px',
                            borderRadius: '50%',
                            backgroundColor: statusMeta.color,
                            boxShadow: `0 0 8px ${statusMeta.color}`,
                            flexShrink: 0
                          }} />
                        )}
                        <span style={{
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          color: isDark ? '#38bdf8' : '#0369a1',
                          fontFamily: 'monospace',
                          padding: '0.15rem 0.42rem',
                          borderRadius: '0.35rem',
                          backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(3, 105, 161, 0.08)',
                          border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.22)' : 'rgba(3, 105, 161, 0.2)'}`
                        }}>
                          {t.ticket_number || `#TCK-${t.id}`}
                        </span>
                        {t.priority === 'urgent' && (
                          <span style={{
                            fontSize: '0.58rem',
                            fontWeight: 800,
                            padding: '0.1rem 0.4rem',
                            borderRadius: '999px',
                            backgroundColor: 'rgba(239, 68, 68, 0.15)',
                            color: isDark ? '#fca5a5' : '#b91c1c',
                            border: '1px solid rgba(239, 68, 68, 0.3)'
                          }}>
                            URGENT
                          </span>
                        )}
                      </div>

                      <span style={{
                        padding: '0.2rem 0.55rem',
                        borderRadius: '999px',
                        fontSize: '0.64rem',
                        fontWeight: 800,
                        backgroundColor: statusMeta.bg,
                        color: statusMeta.color,
                        border: `1px solid ${statusMeta.border}`,
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem'
                      }}>
                        <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: statusMeta.color }} />
                        {statusMeta.shortLabel || statusMeta.label}
                      </span>
                    </div>

                    {/* Store Info & Subject */}
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.2rem', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.74rem', fontWeight: 800, color: theme.textSecondary }}>
                          {storeDisplayName}
                        </span>
                        {storePlan && storePlan !== 'free' && (
                          <span style={{
                            fontSize: '0.56rem',
                            fontWeight: 800,
                            padding: '0.08rem 0.35rem',
                            borderRadius: '4px',
                            backgroundColor: 'rgba(16, 185, 129, 0.15)',
                            color: isDark ? '#34d399' : '#047857',
                            border: '1px solid rgba(16, 185, 129, 0.3)'
                          }}>
                            {storePlan.toUpperCase()}
                          </span>
                        )}
                      </div>

                      <h4 style={{
                        margin: 0,
                        fontSize: '0.88rem',
                        fontWeight: isUnread ? 800 : 700,
                        color: theme.textPrimary,
                        lineHeight: 1.35
                      }}>
                        {t.subject || 'Tiket Bantuan'}
                      </h4>
                    </div>

                    {/* Last message snippet if present */}
                    {lastMsg && (
                      <div style={{
                        padding: '0.45rem 0.6rem',
                        borderRadius: '0.55rem',
                        backgroundColor: theme.cardAlt,
                        border: `1px solid ${theme.border}`,
                        fontSize: '0.74rem',
                        color: theme.textSecondary,
                        lineHeight: 1.35,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}>
                        <strong style={{ color: theme.textPrimary }}>{lastSenderName}: </strong>
                        {lastMsg.message || 'Lampiran'}
                      </div>
                    )}

                    {/* Footer Row: Timestamp, Assignment & Message Count */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', paddingTop: '0.2rem', borderTop: `1px solid ${theme.border}` }}>
                      <span style={{ fontSize: '0.64rem', color: theme.textMuted, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                        <Clock size={11} />
                        {t.last_message_at || t.created_at ? new Date(t.last_message_at || t.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Baru saja'}
                      </span>

                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                        <span style={{
                          fontSize: '0.6rem',
                          fontWeight: 700,
                          padding: '0.12rem 0.38rem',
                          borderRadius: '0.35rem',
                          backgroundColor: t.assigned_agent_id ? 'rgba(16, 185, 129, 0.12)' : theme.cardAlt,
                          color: t.assigned_agent_id ? (isDark ? '#34d399' : '#047857') : theme.textMuted,
                          border: `1px solid ${t.assigned_agent_id ? 'rgba(16, 185, 129, 0.25)' : theme.border}`,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.2rem'
                        }}>
                          <UserCheck size={10} />
                          <span>{t.assigned_agent?.name || (t.assigned_agent_id ? `Agen #${t.assigned_agent_id}` : 'Belum Ditugaskan')}</span>
                        </span>

                        <div style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                          padding: '0.15rem 0.45rem',
                          borderRadius: '0.4rem',
                          backgroundColor: isDark ? 'rgba(56, 189, 248, 0.1)' : 'rgba(3, 105, 161, 0.08)',
                          color: isDark ? '#38bdf8' : '#0369a1',
                          fontSize: '0.66rem',
                          fontWeight: 700
                        }}>
                          <MessageSquare size={11} />
                          <span>{messageCount} Pesan</span>
                          <ChevronRight size={11} />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {/* Load More Button for Server-Side Paginated Feed */}
            {ticketsPagination.has_more && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.45rem', marginTop: '0.4rem', marginBottom: '1.25rem' }}>
                <button
                  type="button"
                  disabled={ticketsLoadingMore}
                  onClick={handleLoadMoreTickets}
                  style={{
                    width: '100%',
                    minHeight: '44px',
                    padding: '0.75rem',
                    borderRadius: '0.85rem',
                    backgroundColor: theme.surface,
                    border: `1.5px dashed ${isDark ? 'rgba(56, 189, 248, 0.4)' : 'rgba(3, 105, 161, 0.4)'}`,
                    color: isDark ? '#38bdf8' : '#0369a1',
                    fontSize: '0.8rem',
                    fontWeight: 800,
                    cursor: ticketsLoadingMore ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.45rem',
                    boxShadow: theme.cardShadow,
                    transition: 'all 0.15s ease'
                  }}
                >
                  {ticketsLoadingMore ? (
                    <>
                      <RefreshCw size={15} className="animate-spin" />
                      <span>Memuat Tiket Berikutnya...</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown size={15} />
                      <span>Muat Lebih Banyak Tiket ({tickets.length} dari {ticketsPagination.total_items})</span>
                    </>
                  )}
                </button>
                <span style={{ fontSize: '0.68rem', color: theme.textMuted }}>
                  Menampilkan {tickets.length} dari {ticketsPagination.total_items} tiket
                </span>
              </div>
            )}
          </div>
        )}
        </ErrorBoundary>
      )}
    </>
  );
};

export default MobilePlatformSupportView;
