import React from 'react';
import { formatSupportDateTime, getFirstName, getMerchantDisplayName, getStoreDisplayName, getStorePlanBadge, getUserRequesterName } from '../utils/platformPortalHelpers';
import { resolveTicketMessageCount, resolveTicketStoreTitle } from '../../../shared/support/supportHelpers';
import { DesktopCustomSelect } from '../components/DesktopCustomSelect';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { SafeImage } from '../components/SafeImage';
import { AlertCircle, AlertTriangle, Bot, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Clock, Download, Eye, FileText, Filter, Image as ImageIcon, Inbox, Lock, MessageSquare, Paperclip, RefreshCw, Search, Send, ShieldCheck, Star, Store, Tag, User, UserCheck, UserPlus, X, Zap } from 'lucide-react';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

const getCategoryLabel = (category?: string): string => {
  switch (category) {
    case 'billing':
      return 'Keuangan & Langganan';
    case 'technical':
      return 'Kendala Teknis & Bug';
    case 'catalog_help':
      return 'Bantuan Katalog & Item';
    case 'account':
      return 'Akun & Keamanan';
    default:
      return 'Pertanyaan Umum';
  }
};

const getQueueStatusStyle = (status: string | undefined, isDark: boolean) => {
  switch (status) {
    case 'open':
      return {
        label: 'Open (Baru)',
        bg: 'rgba(6, 182, 212, 0.14)',
        color: isDark ? '#22d3ee' : '#0e7490',
        border: 'rgba(6, 182, 212, 0.35)',
      };
    case 'in_progress':
      return {
        label: 'Diproses',
        bg: 'rgba(245, 158, 11, 0.14)',
        color: isDark ? '#fbbf24' : '#92400e',
        border: 'rgba(245, 158, 11, 0.35)',
      };
    case 'waiting_user':
      return {
        label: 'Tunggu Merchant',
        bg: 'rgba(168, 85, 247, 0.14)',
        color: isDark ? '#d8b4fe' : '#7e22ce',
        border: 'rgba(168, 85, 247, 0.35)',
      };
    case 'resolved':
      return {
        label: 'Selesai',
        bg: 'rgba(16, 185, 129, 0.14)',
        color: isDark ? '#34d399' : '#047857',
        border: 'rgba(16, 185, 129, 0.35)',
      };
    default:
      return {
        label: status === 'closed' ? 'Ditutup' : String(status || 'OPEN').toUpperCase(),
        bg: 'rgba(100, 116, 139, 0.14)',
        color: isDark ? '#cbd5e1' : '#475569',
        border: 'rgba(100, 116, 139, 0.35)',
      };
  }
};

const renderStoreTierBadge = (planRaw: string | undefined, isDark: boolean, compact = false) => {
  const plan = String(planRaw || '').toLowerCase();
  const normalized = plan === 'enterprise' || plan === 'pro_business'
    ? 'enterprise'
    : plan === 'pro' || plan === 'pro_starter'
      ? 'pro'
      : 'free';

  if (normalized === 'enterprise') {
    return (
      <span
        style={{
          fontSize: compact ? '0.54rem' : '0.56rem',
          fontWeight: 800,
          padding: '0.07rem 0.36rem',
          borderRadius: '4px',
          background: 'linear-gradient(135deg, #a855f7 0%, #7c3aed 100%)',
          color: '#ffffff',
          letterSpacing: '0.03em',
          flexShrink: 0,
        }}
      >
        ENTERPRISE
      </span>
    );
  }
  if (normalized === 'pro') {
    return (
      <span
        style={{
          fontSize: compact ? '0.54rem' : '0.56rem',
          fontWeight: 800,
          padding: '0.07rem 0.36rem',
          borderRadius: '4px',
          background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
          color: '#ffffff',
          letterSpacing: '0.03em',
          flexShrink: 0,
        }}
      >
        PRO
      </span>
    );
  }
  return (
    <span
      style={{
        fontSize: compact ? '0.54rem' : '0.56rem',
        fontWeight: 700,
        padding: '0.07rem 0.36rem',
        borderRadius: '4px',
        backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(100, 116, 139, 0.12)',
        color: isDark ? '#94a3b8' : '#475569',
        letterSpacing: '0.03em',
        flexShrink: 0,
      }}
    >
      FREE
    </span>
  );
};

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
  const chatStreamRef = React.useRef<HTMLDivElement | null>(null);
  const selectedTicketId = selectedTicket?.id ?? null;
  const selectedMessageCount = Array.isArray(selectedTicket?.messages) ? selectedTicket.messages.length : 0;

  React.useEffect(() => {
    const el = chatStreamRef.current;
    if (!el || !selectedTicketId) return;
    const raf = window.requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
    });
    return () => window.cancelAnimationFrame(raf);
  }, [selectedTicketId, selectedMessageCount]);

  const hasActiveFilter =
    ticketsFilter !== 'all' ||
    ticketCategoryFilter !== 'all' ||
    ticketPriorityFilter !== 'all' ||
    ticketSlaFilter !== 'all' ||
    ticketAssignedFilter !== 'all' ||
    Boolean(ticketSearchQuery);

  const renderSlaBadge = (ticket: any) => {
    if (ticket.sla_breached) {
      return (
        <span
          style={{
            fontSize: '0.6rem',
            fontWeight: 800,
            padding: '0.1rem 0.38rem',
            borderRadius: '4px',
            backgroundColor: isDark ? 'rgba(239, 68, 68, 0.18)' : 'rgba(239, 68, 68, 0.1)',
            color: isDark ? '#fca5a5' : '#b91c1c',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            whiteSpace: 'nowrap',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.2rem',
          }}
        >
          <AlertTriangle size={10} strokeWidth={2.4} />
          <span>SLA Lewat</span>
        </span>
      );
    }
    if (ticket.status === 'open' && ticket.sla_due_at) {
      const diffMin = Math.round((new Date(ticket.sla_due_at).getTime() - Date.now()) / (1000 * 60));
      if (diffMin <= 0) {
        return (
          <span
            style={{
              fontSize: '0.6rem',
              fontWeight: 800,
              padding: '0.1rem 0.38rem',
              borderRadius: '4px',
              backgroundColor: isDark ? 'rgba(239, 68, 68, 0.18)' : 'rgba(239, 68, 68, 0.1)',
              color: isDark ? '#fca5a5' : '#b91c1c',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              whiteSpace: 'nowrap',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.2rem',
            }}
          >
            <AlertTriangle size={10} strokeWidth={2.4} />
            <span>SLA Lewat</span>
          </span>
        );
      }
      const hours = Math.floor(diffMin / 60);
      const mins = diffMin % 60;
      const isClose = diffMin < 30;
      return (
        <span
          style={{
            fontSize: '0.6rem',
            fontWeight: 800,
            padding: '0.1rem 0.38rem',
            borderRadius: '4px',
            backgroundColor: isClose
              ? (isDark ? 'rgba(245, 158, 11, 0.18)' : 'rgba(245, 158, 11, 0.12)')
              : (isDark ? 'rgba(16, 185, 129, 0.18)' : 'rgba(16, 185, 129, 0.1)'),
            color: isClose ? (isDark ? '#fbbf24' : '#92400e') : (isDark ? '#34d399' : '#047857'),
            border: `1px solid ${isClose ? 'rgba(245, 158, 11, 0.35)' : 'rgba(16, 185, 129, 0.35)'}`,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.2rem',
            whiteSpace: 'nowrap',
          }}
        >
          <Clock size={10} strokeWidth={2.2} />
          <span>SLA: {hours > 0 ? `${hours}j ` : ''}{mins}m</span>
        </span>
      );
    }
    return null;
  };

  const otherPresences = activePresences.filter((p: any) => (p.admin_id ?? p.user_id) !== currentUser?.id);
  const totalPages = Math.max(1, ticketsPagination.total_pages || 1);

  return (
    <ErrorBoundary sectionName="Pusat Bantuan & Helpdesk">
      <div
        className="animate-fade-in"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.85rem',
          maxWidth: '1440px',
          margin: '0 auto',
          width: '100%',
        }}
      >
        {/* TOP COMPACT COMMAND & KPI STRIP (Matches Admin Merchant Master-Detail Rhythm) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem',
            padding: '0.1rem 0.15rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0, flexWrap: 'wrap' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '0.72rem',
                backgroundColor: isDark ? 'rgba(6, 182, 212, 0.14)' : 'rgba(2, 132, 199, 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: isDark ? '#38bdf8' : '#0369a1',
                border: `1px solid ${theme.border}`,
                flexShrink: 0,
              }}
            >
              <MessageSquare size={18} />
            </div>
            <div style={{ minWidth: 0 }}>
              <h1 style={{ fontSize: '1.12rem', fontWeight: 800, color: theme.textPrimary, margin: 0, letterSpacing: '-0.01em' }}>
                Antrean &amp; Percakapan Helpdesk
              </h1>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.2rem' }}>
                <span style={{ fontSize: '0.73rem', color: theme.textSecondary, fontWeight: 600 }}>
                  Total <strong style={{ color: theme.textPrimary }}>{totalTicketsCount}</strong>
                </span>
                <span style={{ color: theme.textMuted, fontSize: '0.7rem' }}>&bull;</span>
                <button
                  type="button"
                  onClick={() => handleTriageFilterChange(activeTriageFilter === 'open' ? 'all' : 'open')}
                  style={{
                    border: `1px solid ${activeTriageFilter === 'open' ? '#ef4444' : 'rgba(239, 68, 68, 0.28)'}`,
                    backgroundColor: activeTriageFilter === 'open' ? 'rgba(239, 68, 68, 0.16)' : 'rgba(239, 68, 68, 0.08)',
                    color: isDark ? '#fca5a5' : '#b91c1c',
                    fontSize: '0.69rem',
                    fontWeight: 700,
                    padding: '0.14rem 0.5rem',
                    borderRadius: '999px',
                    cursor: 'pointer',
                  }}
                >
                  Perlu Respon ({actionRequiredTicketsCount})
                </button>
                <button
                  type="button"
                  onClick={() => handleTriageFilterChange(activeTriageFilter === 'in_progress' ? 'all' : 'in_progress')}
                  style={{
                    border: `1px solid ${activeTriageFilter === 'in_progress' ? '#f59e0b' : theme.border}`,
                    backgroundColor: activeTriageFilter === 'in_progress' ? 'rgba(245, 158, 11, 0.16)' : theme.surface,
                    color: isDark ? '#fbbf24' : '#92400e',
                    fontSize: '0.69rem',
                    fontWeight: 700,
                    padding: '0.14rem 0.5rem',
                    borderRadius: '999px',
                    cursor: 'pointer',
                  }}
                >
                  Diproses ({inProgressTicketsCount})
                </button>
                <button
                  type="button"
                  onClick={() => handleTriageFilterChange(activeTriageFilter === 'waiting_user' ? 'all' : 'waiting_user')}
                  style={{
                    border: `1px solid ${activeTriageFilter === 'waiting_user' ? '#a855f7' : theme.border}`,
                    backgroundColor: activeTriageFilter === 'waiting_user' ? 'rgba(168, 85, 247, 0.16)' : theme.surface,
                    color: isDark ? '#d8b4fe' : '#7e22ce',
                    fontSize: '0.69rem',
                    fontWeight: 700,
                    padding: '0.14rem 0.5rem',
                    borderRadius: '999px',
                    cursor: 'pointer',
                  }}
                >
                  Tunggu Merchant ({waitingUserTicketsCount})
                </button>
                <button
                  type="button"
                  onClick={() => setTicketPriorityFilter(ticketPriorityFilter === 'urgent' ? 'all' : 'urgent')}
                  style={{
                    border: `1px solid ${ticketPriorityFilter === 'urgent' ? '#ef4444' : theme.border}`,
                    backgroundColor: ticketPriorityFilter === 'urgent' ? 'rgba(239, 68, 68, 0.16)' : theme.surface,
                    color: isDark ? '#fca5a5' : '#b91c1c',
                    fontSize: '0.69rem',
                    fontWeight: 700,
                    padding: '0.14rem 0.5rem',
                    borderRadius: '999px',
                    cursor: 'pointer',
                  }}
                >
                  Urgent ({urgentTicketsCount})
                </button>
                <button
                  type="button"
                  onClick={() => handleTriageFilterChange(activeTriageFilter === 'resolved' ? 'all' : 'resolved')}
                  style={{
                    border: `1px solid ${activeTriageFilter === 'resolved' ? '#10b981' : theme.border}`,
                    backgroundColor: activeTriageFilter === 'resolved' ? 'rgba(16, 185, 129, 0.16)' : theme.surface,
                    color: isDark ? '#34d399' : '#047857',
                    fontSize: '0.69rem',
                    fontWeight: 700,
                    padding: '0.14rem 0.5rem',
                    borderRadius: '999px',
                    cursor: 'pointer',
                  }}
                >
                  Selesai ({resolvedTicketsCount})
                </button>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => {
                fetchCannedTemplates(1, '', 'all', 100, false, true);
                setShowTemplateModal(true);
              }}
              style={{
                padding: '0.45rem 0.85rem',
                borderRadius: '0.58rem',
                fontSize: '0.76rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.38rem',
                backgroundColor: theme.surface,
                color: isDark ? '#38bdf8' : '#0369a1',
                border: `1px solid ${theme.border}`,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              <Zap size={14} />
              <span>Template Balasan</span>
            </button>
            <button
              type="button"
              disabled={ticketsLoading}
              onClick={() => fetchTickets(ticketsPagination.page, true, ticketsPagination.limit)}
              style={{
                padding: '0.45rem 0.85rem',
                borderRadius: '0.58rem',
                fontSize: '0.76rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.38rem',
                backgroundColor: theme.surface,
                color: theme.textPrimary,
                border: `1px solid ${theme.border}`,
                cursor: ticketsLoading ? 'wait' : 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              <RefreshCw size={14} className={ticketsLoading ? 'animate-spin' : undefined} />
              <span>Segarkan</span>
            </button>
          </div>
        </div>

        {/* TWO-SECTION MASTER-DETAIL SPLIT PANE (Left: Queue & Filters | Right: Conversation & Composer) */}
        <div className="desktop-platform-help-split">
          {/* SECTION 1 (LEFT): TICKET QUEUE LIST & FILTERS */}
          <div
            style={{
              minWidth: 0,
              padding: '0.9rem',
              borderRadius: '1.1rem',
              backgroundColor: theme.surface,
              border: `1px solid ${theme.border}`,
              boxShadow: theme.cardShadow,
              display: 'flex',
              flexDirection: 'column',
              gap: '0.7rem',
              height: '100%',
              minHeight: 0,
              boxSizing: 'border-box',
              overflow: 'hidden',
            }}
          >
            {/* Search & Compact Triage Filters */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', flexShrink: 0 }}>
              <div style={{ position: 'relative' }}>
                <Search size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: theme.textMuted, pointerEvents: 'none' }} />
                <input
                  type="text"
                  aria-label="Cari ID, merchant, subjek, atau email tiket"
                  className={`search-input ${isDark ? 'dark-input' : 'light-input'}`}
                  value={ticketSearchQuery}
                  onChange={(e) => setTicketSearchQuery(e.target.value)}
                  placeholder="Cari #TCK, merchant, subjek..."
                  style={{
                    width: '100%',
                    height: '36px',
                    paddingLeft: '2.15rem',
                    paddingRight: ticketSearchQuery ? '2rem' : '0.75rem',
                    borderRadius: '0.6rem',
                    backgroundColor: isDark ? '#0f172a' : '#f8fafc',
                    border: `1px solid ${theme.border}`,
                    color: theme.textPrimary,
                    fontSize: '0.78rem',
                    fontWeight: 500,
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
                {ticketSearchQuery && (
                  <button
                    type="button"
                    aria-label="Bersihkan pencarian tiket"
                    onClick={() => setTicketSearchQuery('')}
                    style={{
                      position: 'absolute',
                      right: '0.55rem',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: theme.textMuted,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '2px',
                    }}
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              {/* Filter Select Row */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.35rem' }}>
                <DesktopCustomSelect
                  value={activeTriageFilter}
                  onChange={handleTriageFilterChange}
                  icon={<Filter size={11} />}
                  highlight={activeTriageFilter !== 'all'}
                  options={supportTriageStatusOptions.map((opt) => ({
                    value: opt.value,
                    label: opt.label,
                    count: opt.count,
                  }))}
                  placeholder="Status"
                  style={{ width: '100%', minWidth: 0 }}
                  triggerStyle={{
                    height: '31px',
                    padding: '0 0.45rem',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    background: activeTriageFilter !== 'all' ? 'var(--primary-glow)' : theme.cardAlt,
                    backgroundColor: activeTriageFilter !== 'all' ? 'var(--primary-glow)' : theme.cardAlt,
                    borderColor: activeTriageFilter !== 'all' ? 'var(--primary)' : theme.border,
                    color: activeTriageFilter !== 'all' ? 'var(--primary)' : theme.textPrimary,
                  }}
                  dropdownStyle={{
                    minWidth: '195px',
                    background: theme.surface,
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    color: theme.textPrimary,
                  }}
                />

                <DesktopCustomSelect
                  value={ticketCategoryFilter}
                  onChange={(val) => setTicketCategoryFilter(val)}
                  icon={<Tag size={11} />}
                  highlight={ticketCategoryFilter !== 'all'}
                  options={desktopTicketCategoryOptions}
                  placeholder="Kategori"
                  style={{ width: '100%', minWidth: 0 }}
                  triggerStyle={{
                    height: '31px',
                    padding: '0 0.45rem',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    background: ticketCategoryFilter !== 'all' ? 'var(--primary-glow)' : theme.cardAlt,
                    backgroundColor: ticketCategoryFilter !== 'all' ? 'var(--primary-glow)' : theme.cardAlt,
                    borderColor: ticketCategoryFilter !== 'all' ? 'var(--primary)' : theme.border,
                    color: ticketCategoryFilter !== 'all' ? 'var(--primary)' : theme.textPrimary,
                  }}
                  dropdownStyle={{
                    minWidth: '190px',
                    background: theme.surface,
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    color: theme.textPrimary,
                  }}
                />

                <DesktopCustomSelect
                  value={ticketPriorityFilter}
                  onChange={(val) => setTicketPriorityFilter(val)}
                  icon={<AlertCircle size={11} />}
                  highlight={ticketPriorityFilter !== 'all'}
                  options={desktopTicketPriorityOptions}
                  placeholder="Prioritas"
                  style={{ width: '100%', minWidth: 0 }}
                  triggerStyle={{
                    height: '31px',
                    padding: '0 0.45rem',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    background: ticketPriorityFilter !== 'all' ? (isDark ? 'rgba(239,68,68,0.18)' : 'rgba(239,68,68,0.1)') : theme.cardAlt,
                    backgroundColor: ticketPriorityFilter !== 'all' ? (isDark ? 'rgba(239,68,68,0.18)' : 'rgba(239,68,68,0.1)') : theme.cardAlt,
                    borderColor: ticketPriorityFilter !== 'all' ? '#ef4444' : theme.border,
                    color: ticketPriorityFilter !== 'all' ? '#ef4444' : theme.textPrimary,
                  }}
                  dropdownStyle={{
                    minWidth: '175px',
                    background: theme.surface,
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    color: theme.textPrimary,
                  }}
                />
              </div>

              {/* Compact Quick Ownership & SLA Toggles */}
              <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setTicketSlaFilter((prev: string) => (prev === 'breached' ? 'all' : 'breached'))}
                  style={{
                    height: '28px',
                    padding: '0 0.55rem',
                    borderRadius: '0.5rem',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    backgroundColor: ticketSlaFilter === 'breached' ? (isDark ? 'rgba(239, 68, 68, 0.2)' : 'rgba(239, 68, 68, 0.12)') : theme.cardAlt,
                    color: ticketSlaFilter === 'breached' ? '#ef4444' : theme.textSecondary,
                    border: `1px solid ${ticketSlaFilter === 'breached' ? '#ef4444' : theme.border}`,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.28rem',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Clock size={11} />
                  <span>SLA Lewat</span>
                  {(ticketsMetrics.sla_breached ?? 0) > 0 && (
                    <span
                      style={{
                        fontSize: '0.6rem',
                        padding: '0 0.3rem',
                        borderRadius: '999px',
                        backgroundColor: ticketSlaFilter === 'breached' ? '#ef4444' : 'rgba(239, 68, 68, 0.18)',
                        color: ticketSlaFilter === 'breached' ? '#ffffff' : '#ef4444',
                        fontWeight: 800,
                      }}
                    >
                      {ticketsMetrics.sla_breached}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setTicketAssignedFilter((prev: string) => (prev === 'me' ? 'all' : 'me'))}
                  style={{
                    height: '28px',
                    padding: '0 0.55rem',
                    borderRadius: '0.5rem',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    backgroundColor: ticketAssignedFilter === 'me' ? 'rgba(59, 130, 246, 0.16)' : theme.cardAlt,
                    color: ticketAssignedFilter === 'me' ? '#3b82f6' : theme.textSecondary,
                    border: `1px solid ${ticketAssignedFilter === 'me' ? '#3b82f6' : theme.border}`,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.28rem',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <UserCheck size={11} />
                  <span>Tiket Saya</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTicketAssignedFilter((prev: string) => (prev === 'unassigned' ? 'all' : 'unassigned'))}
                  style={{
                    height: '28px',
                    padding: '0 0.55rem',
                    borderRadius: '0.5rem',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    backgroundColor: ticketAssignedFilter === 'unassigned' ? 'rgba(245, 158, 11, 0.16)' : theme.cardAlt,
                    color: ticketAssignedFilter === 'unassigned' ? '#f59e0b' : theme.textSecondary,
                    border: `1px solid ${ticketAssignedFilter === 'unassigned' ? '#f59e0b' : theme.border}`,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.28rem',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <UserPlus size={11} />
                  <span>Belum Ditugaskan</span>
                </button>

                {hasActiveFilter && (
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
                      height: '28px',
                      padding: '0 0.5rem',
                      borderRadius: '0.5rem',
                      backgroundColor: 'transparent',
                      border: `1px solid ${theme.border}`,
                      color: theme.textMuted,
                      fontSize: '0.67rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.22rem',
                      marginLeft: 'auto',
                    }}
                  >
                    <X size={11} />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              {ticketsFilter === 'resolved' && (
                <div style={{ display: 'inline-flex', gap: '0.2rem', alignItems: 'center', padding: '0.15rem', backgroundColor: theme.cardAlt, borderRadius: '0.5rem', border: `1px solid ${theme.border}` }}>
                  {[
                    { id: '30d', label: '30 Hari' },
                    { id: '90d', label: '90 Hari' },
                    { id: 'all', label: 'Semua Riwayat' },
                  ].map((tr) => (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => setResolvedTimeRangeFilter(tr.id as any)}
                      style={{
                        flex: 1,
                        padding: '0.22rem 0.4rem',
                        borderRadius: '0.38rem',
                        fontSize: '0.67rem',
                        fontWeight: 700,
                        backgroundColor: resolvedTimeRangeFilter === tr.id ? (isDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(16, 185, 129, 0.12)') : 'transparent',
                        color: resolvedTimeRangeFilter === tr.id ? (isDark ? '#34d399' : '#059669') : theme.textMuted,
                        border: 'none',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {tr.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Scrollable Ticket Cards Queue */}
            <div
              className="catavor-inbox-scroll"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.55rem',
                overflowY: 'auto',
                flex: 1,
                minHeight: 0,
                padding: '0.15rem 0.3rem 0.5rem 0.1rem',
                boxSizing: 'border-box',
              }}
            >
              {ticketsLoading && tickets.length === 0 ? (
                <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: theme.textSecondary }}>
                  <RefreshCw size={22} className="animate-spin" color="var(--primary)" style={{ margin: '0 auto 0.5rem', display: 'block' }} />
                  <p style={{ margin: 0, fontSize: '0.76rem', fontWeight: 600 }}>Memuat antrean tiket...</p>
                </div>
              ) : sortedTickets.length === 0 ? (
                <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: theme.textMuted }}>
                  <Inbox size={30} color="#06b6d4" style={{ margin: '0 auto 0.5rem', opacity: 0.7 }} />
                  <p style={{ margin: 0, fontSize: '0.82rem', fontWeight: 700, color: theme.textPrimary }}>
                    {hasActiveFilter ? 'Tidak Ada Tiket yang Cocok' : 'Semua Tiket Terselesaikan'}
                  </p>
                  <p style={{ margin: '0.25rem 0 0', fontSize: '0.72rem', color: theme.textSecondary }}>
                    {hasActiveFilter ? 'Sesuaikan kata kunci atau reset filter.' : 'Belum ada antrean tiket masuk.'}
                  </p>
                </div>
              ) : (
                sortedTickets.map((t) => {
                  const isSelected = Boolean(
                    selectedTicket &&
                      (selectedTicket.id === t.id ||
                        (selectedTicket.ticket_number && t.ticket_number && selectedTicket.ticket_number === t.ticket_number)),
                  );
                  const st = getQueueStatusStyle(t.status, isDark);
                  const storeDisplayName = resolveTicketStoreTitle(t);
                  const messageCount = resolveTicketMessageCount(t);
                  const msgs = Array.isArray(t.messages) ? t.messages : [];
                  const lastMsg = t.last_msg || (msgs.length > 0 ? msgs[msgs.length - 1] : null);
                  const isUnread = Boolean(t.has_unread || (t.unread_count && t.unread_count > 0));
                  const lastSenderName = lastMsg
                    ? lastMsg.sender_type === 'agent'
                      ? 'CS Support'
                      : getFirstName(getMerchantDisplayName(t, lastMsg.sender))
                    : '';

                  return (
                    <div
                      key={t.id}
                      onClick={() => handleOpenTicketChat(t)}
                      style={{
                        padding: '0.8rem 0.85rem',
                        borderRadius: '0.78rem',
                        border: isSelected
                          ? '1.5px solid var(--primary)'
                          : isUnread
                            ? '1.5px solid rgba(6, 182, 212, 0.7)'
                            : `1px solid ${theme.border}`,
                        backgroundColor: isSelected
                          ? 'var(--primary-glow)'
                          : isUnread
                            ? (isDark ? 'rgba(6, 182, 212, 0.08)' : 'rgba(6, 182, 212, 0.05)')
                            : theme.cardAlt,
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.42rem',
                        position: 'relative',
                        overflow: 'hidden',
                        flexShrink: 0,
                        boxSizing: 'border-box',
                        transition: 'border-color 0.15s ease, background-color 0.15s ease',
                      }}
                    >
                      {(isSelected || isUnread) && (
                        <div
                          style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            width: '3.5px',
                            height: '100%',
                            backgroundColor: isSelected ? 'var(--primary)' : '#06b6d4',
                          }}
                        />
                      )}

                      {/* Top Row: ID + Unread Dot + Status Pill */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', minWidth: 0 }}>
                          {isUnread && (
                            <span
                              title={t.unread_count > 0 ? `${t.unread_count} Pesan Baru` : 'Pesan Baru'}
                              style={{
                                display: 'inline-block',
                                width: '7px',
                                height: '7px',
                                borderRadius: '50%',
                                backgroundColor: '#06b6d4',
                                flexShrink: 0,
                              }}
                            />
                          )}
                          <span
                            style={{
                              fontSize: '0.69rem',
                              fontWeight: 800,
                              color: isSelected ? 'var(--primary)' : (isDark ? '#38bdf8' : '#0369a1'),
                              fontFamily: 'monospace',
                              backgroundColor: theme.surface,
                              padding: '0.1rem 0.38rem',
                              borderRadius: '0.35rem',
                              border: `1px solid ${theme.border}`,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {t.ticket_number || `#TCK-${t.id}`}
                          </span>
                        </div>

                        <span
                          style={{
                            padding: '0.14rem 0.48rem',
                            borderRadius: '999px',
                            fontSize: '0.62rem',
                            fontWeight: 800,
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                            backgroundColor: st.bg,
                            color: st.color,
                            border: `1px solid ${st.border}`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.26rem',
                          }}
                        >
                          <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: st.color, flexShrink: 0 }} />
                          <span>{st.label}</span>
                        </span>
                      </div>

                      {/* Subject */}
                      <h4
                        style={{
                          margin: 0,
                          fontSize: '0.84rem',
                          fontWeight: isUnread || isSelected ? 800 : 700,
                          color: theme.textPrimary,
                          lineHeight: 1.35,
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                          wordBreak: 'break-word',
                        }}
                      >
                        {t.subject || 'Pertanyaan Layanan Merchant'}
                      </h4>

                      {/* Badges Strip */}
                      <div style={{ display: 'flex', gap: '0.3rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <span
                          style={{
                            fontSize: '0.6rem',
                            fontWeight: 700,
                            padding: '0.1rem 0.36rem',
                            borderRadius: '4px',
                            backgroundColor: theme.surface,
                            color: theme.textSecondary,
                            border: `1px solid ${theme.border}`,
                          }}
                        >
                          {getCategoryLabel(t.category)}
                        </span>
                        {(t.priority === 'urgent' || t.priority === 'high') && (
                          <span
                            style={{
                              fontSize: '0.6rem',
                              fontWeight: 800,
                              padding: '0.1rem 0.36rem',
                              borderRadius: '4px',
                              backgroundColor: isDark ? 'rgba(239, 68, 68, 0.2)' : 'rgba(239, 68, 68, 0.1)',
                              color: isDark ? '#fca5a5' : '#b91c1c',
                              border: '1px solid rgba(239, 68, 68, 0.32)',
                              textTransform: 'uppercase',
                            }}
                          >
                            {t.priority}
                          </span>
                        )}
                        {t.assigned_agent_id && (
                          <span
                            style={{
                              fontSize: '0.6rem',
                              fontWeight: 700,
                              padding: '0.1rem 0.36rem',
                              borderRadius: '4px',
                              backgroundColor: 'rgba(16, 185, 129, 0.1)',
                              color: isDark ? '#34d399' : '#047857',
                              border: '1px solid rgba(16, 185, 129, 0.25)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.2rem',
                            }}
                          >
                            <UserCheck size={9} />
                            <span>{t.assigned_agent?.name || `Agen #${t.assigned_agent_id}`}</span>
                          </span>
                        )}
                        {renderSlaBadge(t)}
                        {t.rating && (
                          <span style={{ fontSize: '0.6rem', fontWeight: 800, color: '#f59e0b', display: 'inline-flex', alignItems: 'center', gap: '0.12rem' }}>
                            <Star size={9} fill="#f59e0b" color="#f59e0b" />
                            <span>{t.rating}/5</span>
                          </span>
                        )}
                      </div>

                      {/* Snippet */}
                      {lastMsg ? (
                        <p
                          style={{
                            margin: 0,
                            fontSize: '0.71rem',
                            color: isUnread ? theme.textPrimary : theme.textSecondary,
                            fontWeight: isUnread ? 600 : 400,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          <strong style={{ color: lastMsg.sender_type === 'user' ? '#06b6d4' : 'var(--primary)' }}>
                            {lastSenderName}:
                          </strong>{' '}
                          {lastMsg.message || (lastMsg.attachments?.length ? `[${lastMsg.attachments.length} Lampiran]` : '')}
                        </p>
                      ) : (
                        t.messages?.[0]?.message && (
                          <p
                            style={{
                              margin: 0,
                              fontSize: '0.71rem',
                              color: theme.textSecondary,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {t.messages[0].message}
                          </p>
                        )
                      )}

                      {/* Footer: Store + Tier | Time + Count */}
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          paddingTop: '0.35rem',
                          borderTop: `1px dashed ${theme.border}`,
                          gap: '0.4rem',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', minWidth: 0, flex: 1 }}>
                          <Store size={11} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                          <span
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              color: theme.textPrimary,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {storeDisplayName}
                          </span>
                          {renderStoreTierBadge(t.store?.plan, isDark, true)}
                        </div>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0, fontSize: '0.64rem', color: theme.textMuted }}>
                          <span style={{ whiteSpace: 'nowrap' }}>
                            {formatSupportDateTime(t.last_message_at || t.created_at)}
                          </span>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.18rem',
                              padding: '0.08rem 0.35rem',
                              borderRadius: '0.35rem',
                              backgroundColor: isDark ? 'rgba(6, 182, 212, 0.12)' : 'rgba(6, 182, 212, 0.08)',
                              color: isDark ? '#22d3ee' : '#0e7490',
                              fontWeight: 800,
                            }}
                          >
                            <MessageSquare size={9} />
                            {messageCount}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Compact Footer Pagination for Left Queue Panel */}
            {ticketsPagination.total_items > 0 && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.45rem',
                  paddingTop: '0.65rem',
                  marginTop: 'auto',
                  flexShrink: 0,
                  borderTop: `1px solid ${theme.border}`,
                  fontSize: '0.72rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
                  <span style={{ color: theme.textMuted, fontWeight: 600 }}>
                    {(ticketsPagination.page - 1) * ticketsPagination.limit + 1}&ndash;
                    {Math.min(ticketsPagination.page * ticketsPagination.limit, ticketsPagination.total_items)} dari{' '}
                    <strong style={{ color: theme.textPrimary }}>{ticketsPagination.total_items}</strong>
                  </span>
                  <DesktopCustomSelect
                    value={String(ticketsPagination.limit)}
                    onChange={(val) => {
                      const newLimit = parseInt(val, 10) || 20;
                      fetchTickets(1, false, newLimit);
                    }}
                    options={[10, 20, 50, 100].map((sz) => ({ value: String(sz), label: `${sz}/hal` }))}
                    direction="up"
                    triggerStyle={{ minHeight: '26px', padding: '0.15rem 0.48rem', fontSize: '0.7rem', color: theme.textPrimary }}
                    ariaLabel="Jumlah tiket per halaman"
                  />
                </div>

                {totalPages > 1 && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.35rem', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                      <button
                        type="button"
                        title="Halaman Pertama"
                        disabled={ticketsPagination.page <= 1}
                        onClick={() => fetchTickets(1, false, ticketsPagination.limit)}
                        style={{
                          width: '26px',
                          height: '26px',
                          borderRadius: '0.4rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: theme.cardAlt,
                          color: ticketsPagination.page <= 1 ? theme.textMuted : theme.textPrimary,
                          cursor: ticketsPagination.page <= 1 ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: ticketsPagination.page <= 1 ? 0.45 : 1,
                        }}
                      >
                        <ChevronsLeft size={13} />
                      </button>
                      <button
                        type="button"
                        title="Halaman Sebelumnya"
                        disabled={ticketsPagination.page <= 1}
                        onClick={() => fetchTickets(ticketsPagination.page - 1, false, ticketsPagination.limit)}
                        style={{
                          width: '26px',
                          height: '26px',
                          borderRadius: '0.4rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: theme.cardAlt,
                          color: ticketsPagination.page <= 1 ? theme.textMuted : theme.textPrimary,
                          cursor: ticketsPagination.page <= 1 ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: ticketsPagination.page <= 1 ? 0.45 : 1,
                        }}
                      >
                        <ChevronLeft size={13} />
                      </button>
                      <span style={{ fontWeight: 700, color: theme.textPrimary, padding: '0 0.25rem', fontSize: '0.72rem' }}>
                        {ticketsPagination.page}/{totalPages}
                      </span>
                      <button
                        type="button"
                        title="Halaman Selanjutnya"
                        disabled={ticketsPagination.page >= totalPages}
                        onClick={() => fetchTickets(ticketsPagination.page + 1, false, ticketsPagination.limit)}
                        style={{
                          width: '26px',
                          height: '26px',
                          borderRadius: '0.4rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: theme.cardAlt,
                          color: ticketsPagination.page >= totalPages ? theme.textMuted : theme.textPrimary,
                          cursor: ticketsPagination.page >= totalPages ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: ticketsPagination.page >= totalPages ? 0.45 : 1,
                        }}
                      >
                        <ChevronRight size={13} />
                      </button>
                      <button
                        type="button"
                        title="Halaman Terakhir"
                        disabled={ticketsPagination.page >= totalPages}
                        onClick={() => fetchTickets(totalPages, false, ticketsPagination.limit)}
                        style={{
                          width: '26px',
                          height: '26px',
                          borderRadius: '0.4rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: theme.cardAlt,
                          color: ticketsPagination.page >= totalPages ? theme.textMuted : theme.textPrimary,
                          cursor: ticketsPagination.page >= totalPages ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: ticketsPagination.page >= totalPages ? 0.45 : 1,
                        }}
                      >
                        <ChevronsRight size={13} />
                      </button>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const p = parseInt(ticketsJumpPage, 10);
                        if (!isNaN(p) && p >= 1 && p <= totalPages) {
                          fetchTickets(p, false, ticketsPagination.limit);
                          setTicketsJumpPage('');
                        }
                      }}
                      style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                    >
                      <input
                        type="number"
                        min={1}
                        max={totalPages}
                        placeholder="Hal"
                        value={ticketsJumpPage}
                        onChange={(e) => setTicketsJumpPage(e.target.value)}
                        style={{
                          width: '42px',
                          height: '26px',
                          padding: '0 0.25rem',
                          borderRadius: '0.4rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: theme.cardAlt,
                          color: theme.textPrimary,
                          fontSize: '0.7rem',
                          textAlign: 'center',
                          outline: 'none',
                        }}
                      />
                      <button
                        type="submit"
                        disabled={!ticketsJumpPage}
                        style={{
                          height: '26px',
                          padding: '0 0.45rem',
                          borderRadius: '0.4rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: theme.cardAlt,
                          color: !ticketsJumpPage ? theme.textMuted : theme.textPrimary,
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          cursor: !ticketsJumpPage ? 'not-allowed' : 'pointer',
                          opacity: !ticketsJumpPage ? 0.5 : 1,
                        }}
                      >
                        Go
                      </button>
                    </form>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* SECTION 2 (RIGHT): ACTIVE TICKET CONVERSATION & COMPOSER */}
          <div
            style={{
              padding: '1.1rem 1.2rem',
              borderRadius: '1.1rem',
              backgroundColor: theme.surface,
              border: `1px solid ${theme.border}`,
              boxShadow: theme.cardShadow,
              display: 'flex',
              flexDirection: 'column',
              height: '100%',
              minHeight: 0,
              boxSizing: 'border-box',
              overflow: 'hidden',
            }}
          >
            {selectedTicket ? (
              <div
                key={`portal-desktop-ticket-detail-${selectedTicket.id}`}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  height: '100%',
                  minHeight: 0,
                  gap: '0.65rem',
                  boxSizing: 'border-box',
                }}
              >
                {/* Collision Warning Banner */}
                {otherPresences.length > 0 && (
                  <div
                    style={{
                      padding: '0.55rem 0.85rem',
                      borderRadius: '0.7rem',
                      backgroundColor: isDark ? 'rgba(239, 68, 68, 0.16)' : 'rgba(239, 68, 68, 0.09)',
                      border: '1px solid rgba(239, 68, 68, 0.35)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      color: isDark ? '#fca5a5' : '#b91c1c',
                      fontSize: '0.73rem',
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                    <span>
                      <strong>{otherPresences.map((p: any) => p.admin_name).join(', ')}</strong> juga sedang membuka tiket ini
                      {otherPresences.some((p: any) => p.is_typing) ? ' dan sedang mengetik...' : '.'}
                    </span>
                  </div>
                )}

                {/* Ticket Details Header */}
                <div style={{ paddingBottom: '0.75rem', borderBottom: `1px solid ${theme.border}`, flexShrink: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.45rem', gap: '0.55rem', flexWrap: 'wrap' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                      <span
                        style={{
                          fontSize: '0.78rem',
                          fontWeight: 800,
                          color: isDark ? '#22d3ee' : '#0e7490',
                          fontFamily: 'monospace',
                          letterSpacing: '0.02em',
                          backgroundColor: 'rgba(6, 182, 212, 0.1)',
                          padding: '0.18rem 0.55rem',
                          borderRadius: '0.42rem',
                          border: '1px solid rgba(6, 182, 212, 0.25)',
                        }}
                      >
                        {selectedTicket.ticket_number || `#TCK-${selectedTicket.id}`}
                      </span>
                      <span style={{ fontSize: '0.68rem', color: theme.textMuted, fontWeight: 600 }}>
                        {formatSupportDateTime(selectedTicket.created_at)}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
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
                              gap: '0.32rem',
                              padding: '0.26rem 0.65rem',
                              borderRadius: '999px',
                              backgroundColor: statusMeta.bg,
                              color: statusMeta.color,
                              border: `1px solid ${statusMeta.border}`,
                              fontSize: '0.7rem',
                              fontWeight: 800,
                              cursor: canReplySupport ? 'pointer' : 'default',
                            }}
                            title={canReplySupport ? 'Klik untuk ubah status pengerjaan tiket' : 'Status tiket (Mode Baca Saja)'}
                          >
                            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: statusMeta.color }} />
                            <span>{statusMeta.label}</span>
                            {canReplySupport && <ChevronDown size={11} />}
                          </button>
                        );
                      })()}

                      {(() => {
                        const assignedId = selectedTicket.assigned_agent_id;
                        const isAssignedToMe = Boolean(assignedId && currentUser?.id && Number(assignedId) === Number(currentUser.id));
                        return (
                          canReplySupport && (
                            <button
                              type="button"
                              disabled={assigningTicketId === Number(selectedTicket.id)}
                              onClick={() =>
                                handleAssignTicket(
                                  selectedTicket.id,
                                  isAssignedToMe ? { assigned_agent_id: 0 } : { self: true },
                                )
                              }
                              style={{
                                padding: '0.26rem 0.62rem',
                                borderRadius: '0.5rem',
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                border: `1px solid ${isAssignedToMe ? 'rgba(239, 68, 68, 0.35)' : 'rgba(59, 130, 246, 0.35)'}`,
                                backgroundColor: isAssignedToMe ? 'rgba(239, 68, 68, 0.1)' : 'rgba(59, 130, 246, 0.12)',
                                color: isAssignedToMe ? '#ef4444' : '#3b82f6',
                                cursor: assigningTicketId === Number(selectedTicket.id) ? 'wait' : 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.28rem',
                              }}
                            >
                              <UserPlus size={12} />
                              <span>{isAssignedToMe ? 'Lepas PIC' : 'Klaim Tiket'}</span>
                            </button>
                          )
                        );
                      })()}

                      <button
                        type="button"
                        onClick={() => handleOpenTicketChat(selectedTicket, false)}
                        title="Segarkan percakapan tiket"
                        style={{
                          background: theme.cardAlt,
                          border: `1px solid ${theme.border}`,
                          cursor: 'pointer',
                          color: theme.textSecondary,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          padding: '0.26rem 0.6rem',
                          borderRadius: '0.5rem',
                          fontSize: '0.7rem',
                          fontWeight: 600,
                        }}
                      >
                        <RefreshCw size={12} className={ticketDetailsLoading ? 'animate-spin' : undefined} />
                        <span>Segarkan</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleCloseTicketChat}
                        title="Tutup detail tiket"
                        aria-label="Tutup detail tiket"
                        style={{
                          background: theme.cardAlt,
                          border: `1px solid ${theme.border}`,
                          cursor: 'pointer',
                          color: theme.textMuted,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '28px',
                          height: '28px',
                          borderRadius: '0.45rem',
                        }}
                      >
                        <X size={15} />
                      </button>
                    </div>
                  </div>

                  <h3 style={{ margin: '0 0 0.45rem 0', fontSize: '1.05rem', fontWeight: 800, color: theme.textPrimary, letterSpacing: '-0.01em', lineHeight: 1.35, wordBreak: 'break-word' }}>
                    {selectedTicket.subject || 'Tiket Pertanyaan Pengguna'}
                  </h3>

                  {/* Compact Meta Chips Bar */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.38rem', alignItems: 'center' }}>
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.32rem',
                        padding: '0.18rem 0.52rem',
                        borderRadius: '0.45rem',
                        backgroundColor: 'rgba(56, 189, 248, 0.1)',
                        color: isDark ? '#38bdf8' : '#0369a1',
                        border: '1px solid rgba(56, 189, 248, 0.25)',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                      }}
                    >
                      <Store size={11} />
                      <span>{getStoreDisplayName(selectedTicket)}</span>
                      {renderStoreTierBadge(getStorePlanBadge(selectedTicket), isDark)}
                    </div>

                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                        padding: '0.18rem 0.52rem',
                        borderRadius: '0.45rem',
                        backgroundColor: theme.cardAlt,
                        color: theme.textSecondary,
                        border: `1px solid ${theme.border}`,
                        fontSize: '0.68rem',
                        fontWeight: 600,
                      }}
                    >
                      <User size={11} style={{ color: theme.textMuted }} />
                      <span style={{ color: theme.textPrimary, fontWeight: 700 }}>{getUserRequesterName(selectedTicket)}</span>
                      {(selectedTicket.user?.email || selectedTicket.user_email) && (
                        <span style={{ opacity: 0.78, fontSize: '0.64rem' }}>
                          ({selectedTicket.user?.email || selectedTicket.user_email})
                        </span>
                      )}
                    </div>

                    <span
                      style={{
                        fontSize: '0.67rem',
                        fontWeight: 700,
                        padding: '0.18rem 0.52rem',
                        borderRadius: '0.45rem',
                        backgroundColor: theme.cardAlt,
                        color: theme.textSecondary,
                        border: `1px solid ${theme.border}`,
                      }}
                    >
                      {getCategoryLabel(selectedTicket.category)}
                    </span>

                    <span
                      style={{
                        fontSize: '0.67rem',
                        fontWeight: 800,
                        padding: '0.18rem 0.52rem',
                        borderRadius: '0.45rem',
                        backgroundColor: selectedTicket.priority === 'urgent' || selectedTicket.priority === 'high' ? 'rgba(239, 68, 68, 0.14)' : 'rgba(6, 182, 212, 0.1)',
                        color: selectedTicket.priority === 'urgent' || selectedTicket.priority === 'high' ? '#ef4444' : '#06b6d4',
                        border: `1px solid ${selectedTicket.priority === 'urgent' || selectedTicket.priority === 'high' ? 'rgba(239, 68, 68, 0.28)' : 'rgba(6, 182, 212, 0.25)'}`,
                      }}
                    >
                      Urgensi: {String(selectedTicket.priority || 'medium').toUpperCase()}
                    </span>

                    {(() => {
                      const assignedId = selectedTicket.assigned_agent_id;
                      const assignedName = selectedTicket.assigned_agent?.name || (assignedId ? `Agen #${assignedId}` : '');
                      const isAssignedToMe = Boolean(assignedId && currentUser?.id && Number(assignedId) === Number(currentUser.id));
                      return (
                        <span
                          style={{
                            fontSize: '0.67rem',
                            fontWeight: 700,
                            padding: '0.18rem 0.52rem',
                            borderRadius: '0.45rem',
                            backgroundColor: assignedId ? 'rgba(16, 185, 129, 0.1)' : theme.cardAlt,
                            color: assignedId ? '#10b981' : theme.textMuted,
                            border: `1px solid ${assignedId ? 'rgba(16, 185, 129, 0.25)' : theme.border}`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.26rem',
                          }}
                        >
                          <UserCheck size={11} />
                          <span>{assignedId ? (isAssignedToMe ? 'Ditangani Anda' : `PIC: ${assignedName}`) : 'Belum Ditugaskan'}</span>
                        </span>
                      );
                    })()}

                    {selectedTicket.sla_due_at && (
                      <span
                        style={{
                          fontSize: '0.67rem',
                          fontWeight: 700,
                          padding: '0.18rem 0.52rem',
                          borderRadius: '0.45rem',
                          backgroundColor: selectedTicket.sla_breached ? 'rgba(239, 68, 68, 0.1)' : (selectedTicket.first_response_at ? 'rgba(16, 185, 129, 0.1)' : 'rgba(56, 189, 248, 0.1)'),
                          color: selectedTicket.sla_breached ? '#ef4444' : (selectedTicket.first_response_at ? '#10b981' : (isDark ? '#38bdf8' : '#0369a1')),
                          border: `1px solid ${selectedTicket.sla_breached ? 'rgba(239, 68, 68, 0.25)' : (selectedTicket.first_response_at ? 'rgba(16, 185, 129, 0.25)' : 'rgba(56, 189, 248, 0.25)')}`,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                        }}
                      >
                        <Clock size={11} />
                        <span>
                          {selectedTicket.sla_breached
                            ? 'SLA Terlewat'
                            : selectedTicket.first_response_at
                              ? 'SLA Terpenuhi'
                              : 'SLA Berjalan'}
                        </span>
                      </span>
                    )}

                    {selectedTicket.rating && (
                      <span
                        title={selectedTicket.rating_comment || 'Ulasan Kepuasan Merchant'}
                        style={{
                          fontSize: '0.67rem',
                          fontWeight: 800,
                          padding: '0.18rem 0.52rem',
                          borderRadius: '0.45rem',
                          backgroundColor: 'rgba(245, 158, 11, 0.12)',
                          color: isDark ? '#fbbf24' : '#92400e',
                          border: '1px solid rgba(245, 158, 11, 0.28)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                        }}
                      >
                        <Star size={11} fill="#f59e0b" color="#f59e0b" />
                        <span>CSAT {selectedTicket.rating}/5</span>
                      </span>
                    )}
                  </div>

                  {/* Lifecycle Banners */}
                  {selectedTicket.status === 'resolved' && (
                    <div
                      style={{
                        marginTop: '0.55rem',
                        padding: '0.5rem 0.75rem',
                        borderRadius: '0.65rem',
                        backgroundColor: isDark ? 'rgba(16, 185, 129, 0.12)' : 'rgba(16, 185, 129, 0.08)',
                        border: '1px solid rgba(16, 185, 129, 0.3)',
                        color: isDark ? '#34d399' : '#047857',
                        fontSize: '0.72rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.6rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700 }}>
                        <CheckCircle2 size={14} color="#10b981" />
                        <span>Terselesaikan (Masa Sanggah 7 Hari)</span>
                      </div>
                      {canReplySupport && (
                        <div style={{ display: 'flex', gap: '0.35rem' }}>
                          <button
                            type="button"
                            onClick={() => handleUpdateTicketStatus(selectedTicket.id, 'closed')}
                            style={{
                              padding: '0.25rem 0.55rem',
                              borderRadius: '0.42rem',
                              backgroundColor: isDark ? 'rgba(100, 116, 139, 0.2)' : 'rgba(100, 116, 139, 0.1)',
                              border: `1px solid ${isDark ? 'rgba(100, 116, 139, 0.4)' : 'rgba(100, 116, 139, 0.25)'}`,
                              color: isDark ? '#cbd5e1' : '#334155',
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.28rem',
                            }}
                          >
                            <Lock size={11} />
                            <span>Kunci &amp; Tutup</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateTicketStatus(selectedTicket.id, 'in_progress')}
                            style={{
                              padding: '0.25rem 0.55rem',
                              borderRadius: '0.42rem',
                              backgroundColor: 'transparent',
                              border: `1px solid ${theme.border}`,
                              color: theme.textSecondary,
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.28rem',
                            }}
                          >
                            <RefreshCw size={11} />
                            <span>Buka Kembali</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {selectedTicket.status === 'closed' && (
                    <div
                      style={{
                        marginTop: '0.55rem',
                        padding: '0.5rem 0.75rem',
                        borderRadius: '0.65rem',
                        backgroundColor: isDark ? 'rgba(100, 116, 139, 0.14)' : 'rgba(100, 116, 139, 0.08)',
                        border: '1px solid rgba(100, 116, 139, 0.3)',
                        color: isDark ? '#94a3b8' : '#475569',
                        fontSize: '0.72rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700 }}>
                        <Lock size={13} />
                        <span>Arsip Permanen (Read-Only)</span>
                      </div>
                      {canReplySupport && (
                        <button
                          type="button"
                          onClick={() => handleUpdateTicketStatus(selectedTicket.id, 'in_progress')}
                          style={{
                            padding: '0.24rem 0.55rem',
                            borderRadius: '0.42rem',
                            backgroundColor: isDark ? 'rgba(6, 182, 212, 0.15)' : 'rgba(6, 182, 212, 0.1)',
                            border: '1px solid rgba(6, 182, 212, 0.3)',
                            color: isDark ? '#22d3ee' : '#0e7490',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.28rem',
                          }}
                        >
                          <RefreshCw size={11} />
                          <span>Buka Kembali</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Scrollable Discussion Thread */}
                <div
                  ref={chatStreamRef}
                  className="catavor-inbox-scroll"
                  style={{
                    flex: 1,
                    minHeight: 0,
                    overflowY: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.75rem',
                    padding: '0.25rem 0.45rem 0.5rem 0.1rem',
                    boxSizing: 'border-box',
                  }}
                >
                  {ticketDetailsLoading ? (
                    <div style={{ padding: '3rem 1rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.8rem' }}>
                      <RefreshCw size={22} className="animate-spin" style={{ margin: '0 auto 0.5rem', display: 'block', color: '#06b6d4' }} />
                      Memuat riwayat percakapan tiket...
                    </div>
                  ) : !selectedTicket.messages || selectedTicket.messages.length === 0 ? (
                    <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: theme.textMuted, fontSize: '0.8rem' }}>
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
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', margin: '0.35rem 0', width: '100%' }}>
                                <div style={{ flex: 1, height: '1px', backgroundColor: 'rgba(6, 182, 212, 0.4)' }} />
                                <span
                                  style={{
                                    fontSize: '0.63rem',
                                    fontWeight: 800,
                                    color: isDark ? '#38bdf8' : '#0369a1',
                                    backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(2, 132, 199, 0.08)',
                                    padding: '0.14rem 0.55rem',
                                    borderRadius: '999px',
                                    border: '1px solid rgba(6, 182, 212, 0.35)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.25rem',
                                  }}
                                >
                                  <span style={{ display: 'inline-block', width: '4px', height: '4px', borderRadius: '50%', backgroundColor: '#06b6d4' }} />
                                  Pesan Baru Belum Terbaca
                                </span>
                                <div style={{ flex: 1, height: '1px', backgroundColor: 'rgba(6, 182, 212, 0.4)' }} />
                              </div>
                            )}

                            {isSystemBot ? (
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
                                <div
                                  style={{
                                    maxWidth: '94%',
                                    width: '100%',
                                    boxSizing: 'border-box',
                                    padding: '0.75rem 0.95rem',
                                    borderRadius: '0.9rem',
                                    backgroundColor: isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(2, 132, 199, 0.05)',
                                    border: isDark ? '1px solid rgba(56, 189, 248, 0.28)' : '1px solid rgba(2, 132, 199, 0.2)',
                                  }}
                                >
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.65rem', marginBottom: '0.3rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                      <Bot size={13} color={isDark ? '#38bdf8' : '#0369a1'} />
                                      <strong style={{ fontSize: '0.73rem', color: isDark ? '#38bdf8' : '#0369a1', fontWeight: 800 }}>
                                        Sistem Otomatis Catavor
                                      </strong>
                                    </div>
                                    <span style={{ fontSize: '0.62rem', color: theme.textMuted, fontWeight: 600 }}>
                                      {formatSupportDateTime(msg.created_at)}
                                    </span>
                                  </div>
                                  <p style={{ margin: 0, fontSize: '0.8rem', color: theme.textPrimary, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                                    {msg.message}
                                  </p>
                                </div>
                              </div>
                            ) : isInternal ? (
                              <div
                                style={{
                                  padding: '0.75rem 0.95rem',
                                  borderRadius: '0.9rem',
                                  backgroundColor: isDark ? 'rgba(245, 158, 11, 0.12)' : 'rgba(245, 158, 11, 0.08)',
                                  border: isDark ? '1px dashed rgba(245, 158, 11, 0.45)' : '1px dashed rgba(245, 158, 11, 0.5)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.32rem',
                                  boxSizing: 'border-box',
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                                  <span style={{ fontSize: '0.69rem', fontWeight: 800, color: isDark ? '#fbbf24' : '#92400e', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                    <Lock size={11} /> CATATAN INTERNAL CS (Hanya Terlihat Tim Admin)
                                  </span>
                                  <span style={{ fontSize: '0.62rem', color: theme.textMuted, fontWeight: 600 }}>
                                    {formatSupportDateTime(msg.created_at)}
                                  </span>
                                </div>
                                <div style={{ fontSize: '0.7rem', color: theme.textSecondary, fontWeight: 600 }}>
                                  Oleh: {msg.sender?.name || 'Staf Admin'}
                                </div>
                                {msg.message && (
                                  <p style={{ margin: 0, fontSize: '0.8rem', color: theme.textPrimary, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                                    {msg.message}
                                  </p>
                                )}
                                {Array.isArray(msg.attachments) && msg.attachments.length > 0 && (
                                  <div style={{ marginTop: '0.45rem', paddingTop: '0.4rem', borderTop: '1px dashed rgba(245, 158, 11, 0.3)', display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                                    {msg.attachments.map((att: any, aIdx: number) => {
                                      const isPDF = (att.file_type || '').includes('pdf') || (att.file_name || '').toLowerCase().endsWith('.pdf') || (att.file_url || '').toLowerCase().endsWith('.pdf');
                                      return (
                                        <div key={aIdx} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.35rem 0.55rem', borderRadius: '0.5rem', backgroundColor: isDark ? 'rgba(15, 23, 42, 0.7)' : '#ffffff', border: '1px solid rgba(245, 158, 11, 0.35)', fontSize: '0.72rem' }}>
                                          {isPDF ? <FileText size={13} color="#ef4444" /> : <ImageIcon size={13} color="#f59e0b" />}
                                          <span style={{ maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 700 }}>{att.file_name || 'Lampiran'}</span>
                                          <button type="button" onClick={(e) => { e.stopPropagation(); openDocumentPreview(att); }} style={{ padding: '0.18rem 0.42rem', borderRadius: '0.32rem', border: 'none', backgroundColor: '#0284c7', color: '#ffffff', fontSize: '0.67rem', fontWeight: 700, cursor: 'pointer' }}>Preview</button>
                                          <button type="button" onClick={(e) => handleDownloadDocument(att, e)} style={{ padding: '0.18rem 0.42rem', borderRadius: '0.32rem', border: `1px solid ${theme.border}`, backgroundColor: 'transparent', color: theme.textPrimary, fontSize: '0.67rem', fontWeight: 600, cursor: 'pointer' }}>Unduh</button>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: isAgent ? 'flex-end' : 'flex-start', width: '100%' }}>
                                <div
                                  style={{
                                    maxWidth: isInitialInquiry ? '100%' : '82%',
                                    width: isInitialInquiry ? '100%' : 'auto',
                                    minWidth: msg.attachments && msg.attachments.length > 0 ? '230px' : undefined,
                                    boxSizing: 'border-box',
                                    overflowWrap: 'anywhere',
                                    wordBreak: 'break-word',
                                    padding: '0.85rem 1rem',
                                    borderRadius: isInitialInquiry
                                      ? '0.95rem'
                                      : isAgent
                                        ? '0.95rem 0.95rem 0.25rem 0.95rem'
                                        : '0.95rem 0.95rem 0.95rem 0.25rem',
                                    backgroundColor: isInitialInquiry
                                      ? (isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(2, 132, 199, 0.05)')
                                      : isAgent
                                        ? (isDark ? 'rgba(6, 182, 212, 0.18)' : 'rgba(2, 132, 199, 0.1)')
                                        : theme.cardAlt,
                                    color: theme.textPrimary,
                                    border: isInitialInquiry
                                      ? (isDark ? '1px solid rgba(56, 189, 248, 0.35)' : '1px solid rgba(2, 132, 199, 0.22)')
                                      : isAgent
                                        ? (isDark ? '1px solid rgba(6, 182, 212, 0.35)' : '1px solid rgba(2, 132, 199, 0.22)')
                                        : `1px solid ${theme.border}`,
                                  }}
                                >
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.65rem', marginBottom: '0.32rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.28rem', flexWrap: 'wrap' }}>
                                      {isAgent ? <ShieldCheck size={12} color="#06b6d4" /> : <Store size={12} color={isDark ? '#38bdf8' : '#0369a1'} />}
                                      <strong style={{ fontSize: '0.73rem', color: isAgent ? '#06b6d4' : (isDark ? '#38bdf8' : '#0369a1'), fontWeight: 800 }}>
                                        {isAgent ? (msg.sender?.name || 'Catavor Support (Staf)') : getStoreDisplayName(selectedTicket)}
                                      </strong>
                                      {!isAgent && (
                                        <span style={{ fontSize: '0.62rem', color: theme.textMuted, fontWeight: 600 }}>
                                          ({getUserRequesterName(selectedTicket, msg.sender)})
                                        </span>
                                      )}
                                    </div>
                                    <span style={{ fontSize: '0.61rem', color: theme.textMuted, fontWeight: 600, flexShrink: 0 }}>
                                      {formatSupportDateTime(msg.created_at)}
                                    </span>
                                  </div>

                                  {msg.message && (
                                    <p style={{ margin: 0, fontSize: '0.81rem', color: theme.textPrimary, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                                      {msg.message}
                                    </p>
                                  )}

                                  {msg.attachments && msg.attachments.length > 0 && (
                                    <div style={{ marginTop: msg.message ? '0.6rem' : '0.2rem', paddingTop: msg.message ? '0.45rem' : 0, borderTop: msg.message ? `1px solid ${theme.border}` : 'none' }}>
                                      <div style={{ fontSize: '0.66rem', fontWeight: 700, color: theme.textSecondary, marginBottom: '0.32rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                        <Paperclip size={11} color={isAgent ? '#06b6d4' : '#38bdf8'} /> {msg.attachments.length} Lampiran Berkas:
                                      </div>
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.48rem' }}>
                                        {msg.attachments.map((att: any, aIdx: number) => {
                                          const isPDF =
                                            (att.file_type || '').includes('pdf') ||
                                            (att.file_name || '').toLowerCase().endsWith('.pdf') ||
                                            (att.file_url || '').toLowerCase().endsWith('.pdf');
                                          const isImage =
                                            (att.file_type && att.file_type.startsWith('image/')) ||
                                            /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_name || '') ||
                                            /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_url || '');

                                          return (
                                            <div
                                              key={aIdx}
                                              style={{
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: '0.48rem',
                                                padding: '0.58rem 0.68rem',
                                                borderRadius: '0.72rem',
                                                backgroundColor: isDark ? 'rgba(15, 23, 42, 0.72)' : '#ffffff',
                                                border: `1px solid ${theme.border}`,
                                                maxWidth: '340px',
                                                width: '100%',
                                                boxSizing: 'border-box',
                                              }}
                                            >
                                              <div
                                                onClick={() => openDocumentPreview(att)}
                                                style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', cursor: 'pointer', width: '100%' }}
                                                title="Klik untuk pratinjau berkas"
                                              >
                                                <div
                                                  style={{
                                                    width: '34px',
                                                    height: '34px',
                                                    borderRadius: '0.45rem',
                                                    backgroundColor: isPDF ? 'rgba(239, 68, 68, 0.14)' : 'rgba(14, 165, 233, 0.14)',
                                                    border: `1px solid ${isPDF ? 'rgba(239, 68, 68, 0.35)' : 'rgba(14, 165, 233, 0.35)'}`,
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    flexShrink: 0,
                                                  }}
                                                >
                                                  {isPDF ? <FileText size={17} color="#ef4444" /> : <ImageIcon size={17} color="#0284c7" />}
                                                </div>
                                                <div style={{ minWidth: 0, flex: 1 }}>
                                                  <div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '0.76rem', color: theme.textPrimary }}>
                                                    {att.file_name || (isPDF ? 'Dokumen.pdf' : isImage ? 'Lampiran_Gambar.jpg' : 'Berkas_Lampiran')}
                                                  </div>
                                                  <div style={{ fontSize: '0.64rem', color: theme.textMuted, fontWeight: 600 }}>
                                                    {isPDF ? 'Dokumen PDF' : isImage ? 'Lampiran Gambar' : 'Berkas'}
                                                    {att.file_size ? ` • ${(att.file_size / 1024).toFixed(0)} KB` : ''}
                                                  </div>
                                                </div>
                                              </div>
                                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem', paddingTop: '0.42rem', borderTop: `1px solid ${theme.border}` }}>
                                                <button
                                                  type="button"
                                                  onClick={(e) => { e.stopPropagation(); openDocumentPreview(att); }}
                                                  style={{
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    gap: '0.28rem',
                                                    padding: '0.32rem 0.45rem',
                                                    borderRadius: '0.42rem',
                                                    backgroundColor: '#0284c7',
                                                    color: '#ffffff',
                                                    border: 'none',
                                                    fontSize: '0.7rem',
                                                    fontWeight: 700,
                                                    cursor: 'pointer',
                                                  }}
                                                >
                                                  <Eye size={12} /> Preview
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={(e) => handleDownloadDocument(att, e)}
                                                  style={{
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    gap: '0.28rem',
                                                    padding: '0.32rem 0.45rem',
                                                    borderRadius: '0.42rem',
                                                    backgroundColor: theme.cardAlt,
                                                    color: theme.textPrimary,
                                                    border: `1px solid ${theme.border}`,
                                                    fontSize: '0.7rem',
                                                    fontWeight: 700,
                                                    cursor: 'pointer',
                                                  }}
                                                >
                                                  <Download size={12} /> Unduh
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
                  <div ref={messagesEndRef} />
                </div>

                {/* Docked Reply Composer Inside Right Panel */}
                {selectedTicket.status === 'closed' ? (
                  <div style={{ paddingTop: '0.65rem', borderTop: `1px solid ${theme.border}`, flexShrink: 0 }}>
                    <div
                      style={{
                        padding: '0.65rem 0.85rem',
                        borderRadius: '0.7rem',
                        backgroundColor: theme.cardAlt,
                        color: theme.textMuted,
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.4rem',
                        border: `1px solid ${theme.border}`,
                      }}
                    >
                      <Lock size={14} />
                      <span>Tiket telah ditutup permanen (Read-Only). Balasan dinonaktifkan.</span>
                    </div>
                  </div>
                ) : !canReplySupport ? (
                  <div style={{ paddingTop: '0.65rem', borderTop: `1px solid ${theme.border}`, flexShrink: 0 }}>
                    <div
                      style={{
                        padding: '0.72rem 0.9rem',
                        borderRadius: '0.7rem',
                        backgroundColor: theme.cardAlt,
                        border: `1px solid ${theme.border}`,
                        color: theme.textMuted,
                        fontSize: '0.76rem',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        justifyContent: 'center',
                      }}
                    >
                      <Lock size={14} />
                      <span>Mode Hanya Baca: Akun Anda hanya memiliki izin membaca riwayat tiket.</span>
                    </div>
                  </div>
                ) : (
                  <div style={{ paddingTop: '0.65rem', borderTop: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', gap: '0.5rem', flexShrink: 0 }}>
                    {/* Reply Mode + Status + Quick Template Toolbar */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <div
                        style={{
                          display: 'inline-grid',
                          gridTemplateColumns: '1fr 1fr',
                          gap: '0.22rem',
                          backgroundColor: theme.cardAlt,
                          borderRadius: '0.58rem',
                          padding: '3px',
                          border: `1px solid ${theme.border}`,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => setIsInternalNote(false)}
                          style={{
                            padding: '0.32rem 0.65rem',
                            borderRadius: '0.45rem',
                            fontSize: '0.72rem',
                            fontWeight: !isInternalNote ? 800 : 600,
                            backgroundColor: !isInternalNote ? (isDark ? '#1e293b' : '#ffffff') : 'transparent',
                            color: !isInternalNote ? (isDark ? '#38bdf8' : '#0369a1') : theme.textSecondary,
                            border: 'none',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          Balas Merchant
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsInternalNote(true)}
                          style={{
                            padding: '0.32rem 0.65rem',
                            borderRadius: '0.45rem',
                            fontSize: '0.72rem',
                            fontWeight: isInternalNote ? 800 : 600,
                            backgroundColor: isInternalNote ? (isDark ? 'rgba(245, 158, 11, 0.2)' : 'rgba(245, 158, 11, 0.16)') : 'transparent',
                            color: isInternalNote ? (isDark ? '#fbbf24' : '#b45309') : theme.textSecondary,
                            border: 'none',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.28rem',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          <Lock size={11} />
                          <span>Catatan Internal</span>
                        </button>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        {(() => {
                          const statusMeta = getTicketStatusMeta(selectedTicket.status);
                          return (
                            <button
                              type="button"
                              onClick={() => setShowFooterStatusMenu(true)}
                              style={{
                                height: '30px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                padding: '0 0.6rem',
                                borderRadius: '999px',
                                backgroundColor: statusMeta.bg,
                                color: statusMeta.color,
                                border: `1px solid ${statusMeta.border}`,
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: statusMeta.color }} />
                              <span>Status: {statusMeta.shortLabel}</span>
                              <ChevronDown size={11} />
                            </button>
                          );
                        })()}

                        <button
                          type="button"
                          onClick={() => {
                            fetchCannedTemplates(1, '', 'all', 100, false, true);
                            setShowTemplateModal(true);
                          }}
                          style={{
                            height: '30px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            padding: '0 0.6rem',
                            borderRadius: '999px',
                            backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(2, 132, 199, 0.08)',
                            color: isDark ? '#38bdf8' : '#0369a1',
                            border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(2, 132, 199, 0.22)'}`,
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          <Zap size={12} />
                          <span>Template</span>
                        </button>
                      </div>
                    </div>

                    {/* Attachment Previews */}
                    {ticketReplyAttachments.length > 0 && (
                      <div style={{ display: 'flex', gap: '0.45rem', overflowX: 'auto', padding: '0.15rem 0', alignItems: 'center' }}>
                        {ticketReplyAttachments.map((att, idx) => (
                          <div
                            key={idx}
                            style={{
                              position: 'relative',
                              width: '40px',
                              height: '40px',
                              borderRadius: '0.45rem',
                              overflow: 'hidden',
                              border: `1px solid ${theme.borderStrong}`,
                              flexShrink: 0,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: (att.file_type === 'application/pdf' || att.file_name?.toLowerCase().endsWith('.pdf')) ? 'rgba(239,68,68,0.1)' : 'transparent',
                            }}
                          >
                            {att.file_type === 'application/pdf' || att.file_name?.toLowerCase().endsWith('.pdf') ? (
                              <div
                                onClick={() => openDocumentPreview(att)}
                                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%' }}
                                title="Lihat pratinjau PDF"
                              >
                                <FileText size={18} color="#ef4444" />
                              </div>
                            ) : (
                              <SafeImage
                                src={att.blob_url || att.file_url}
                                alt={att.file_name || 'Lampiran'}
                                emptyLabel="Belum ada gambar"
                                errorLabel="Gambar rusak"
                                compact={true}
                                objectFit="cover"
                                isDark={isDark}
                                onPreview={() => openDocumentPreview(att)}
                                title="Lihat pratinjau gambar"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() => setTicketReplyAttachments((prev: any[]) => prev.filter((_: any, i: number) => i !== idx))}
                              style={{
                                position: 'absolute',
                                top: 2,
                                right: 2,
                                width: '15px',
                                height: '15px',
                                borderRadius: '50%',
                                backgroundColor: 'rgba(15, 23, 42, 0.85)',
                                color: '#ffffff',
                                border: 'none',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                padding: 0,
                              }}
                              aria-label="Hapus lampiran"
                            >
                              <X size={10} />
                            </button>
                          </div>
                        ))}
                        <span style={{ fontSize: '0.67rem', color: theme.textSecondary }}>
                          {ticketReplyAttachments.length} lampiran
                        </span>
                      </div>
                    )}

                    {/* Textarea + Upload + Send */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-end',
                        gap: '0.45rem',
                        backgroundColor: isInternalNote ? (isDark ? 'rgba(245, 158, 11, 0.08)' : 'rgba(245, 158, 11, 0.05)') : theme.cardAlt,
                        borderRadius: '0.78rem',
                        padding: '0.35rem 0.45rem 0.35rem 0.6rem',
                        border: isInternalNote
                          ? '1.5px solid rgba(245, 158, 11, 0.42)'
                          : `1.5px solid ${theme.border}`,
                      }}
                    >
                      <input
                        type="file"
                        id="admin-ticket-reply-file"
                        multiple
                        accept="image/png, image/jpeg, image/webp, application/pdf, .pdf"
                        style={{ display: 'none' }}
                        onChange={(e) => handleUploadTicketAttachment(e.target.files)}
                      />

                      <button
                        type="button"
                        disabled={isUploadingTicketAttachment || ticketReplyAttachments.length >= 5}
                        onClick={() => document.getElementById('admin-ticket-reply-file')?.click()}
                        style={{
                          width: '34px',
                          height: '34px',
                          borderRadius: '0.5rem',
                          backgroundColor: 'transparent',
                          border: 'none',
                          color: theme.textSecondary,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          flexShrink: 0,
                          padding: 0,
                        }}
                        title="Lampirkan Foto atau PDF"
                      >
                        {isUploadingTicketAttachment ? <RefreshCw size={15} className="animate-spin" /> : <Paperclip size={17} />}
                      </button>

                      <textarea
                        ref={mobileTicketTextareaRef}
                        rows={2}
                        placeholder={isInternalNote ? 'Tulis catatan internal tim CS...' : 'Ketik balasan untuk merchant...'}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        style={{
                          flex: 1,
                          minHeight: '38px',
                          maxHeight: '112px',
                          padding: '0.38rem 0.25rem',
                          backgroundColor: 'transparent',
                          border: 'none',
                          color: theme.textPrimary,
                          fontSize: '0.82rem',
                          lineHeight: 1.45,
                          resize: 'none',
                          overflowY: 'auto',
                          outline: 'none',
                          boxSizing: 'border-box',
                        }}
                      />

                      <button
                        type="button"
                        disabled={(!replyText.trim() && ticketReplyAttachments.length === 0) || actionLoading}
                        onClick={() => handleAdminReply(false)}
                        style={{
                          height: '34px',
                          padding: '0 0.85rem',
                          borderRadius: '0.58rem',
                          backgroundColor: isInternalNote ? '#f59e0b' : (isDark ? '#38bdf8' : '#0369a1'),
                          color: isInternalNote ? '#000000' : '#ffffff',
                          border: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.35rem',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          flexShrink: 0,
                          opacity: (!replyText.trim() && ticketReplyAttachments.length === 0) || actionLoading ? 0.38 : 1,
                        }}
                        title={isInternalNote ? 'Simpan Catatan Internal' : 'Kirim Balasan'}
                      >
                        {actionLoading ? <RefreshCw size={14} className="animate-spin" /> : <Send size={14} />}
                        <span>{isInternalNote ? 'Simpan' : 'Kirim'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div
                key="portal-desktop-ticket-empty"
                style={{
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  padding: '2.5rem 2rem',
                  color: theme.textMuted,
                }}
              >
                <div
                  style={{
                    width: '56px',
                    height: '56px',
                    borderRadius: '1rem',
                    backgroundColor: isDark ? 'rgba(6, 182, 212, 0.12)' : 'rgba(2, 132, 199, 0.08)',
                    border: `1px solid ${theme.border}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: isDark ? '#38bdf8' : '#0369a1',
                    marginBottom: '0.9rem',
                  }}
                >
                  <MessageSquare size={26} />
                </div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: theme.textPrimary, margin: '0 0 0.45rem 0' }}>
                  Pilih Tiket Bantuan
                </h3>
                <p style={{ fontSize: '0.82rem', color: theme.textSecondary, margin: '0 0 1.25rem 0', maxWidth: '380px', lineHeight: 1.55 }}>
                  Klik salah satu tiket dari antrean di sebelah kiri untuk membaca percakapan merchant, memberi catatan internal, atau mengirim balasan.
                </p>
                {sortedTickets.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleOpenTicketChat(sortedTickets[0])}
                    style={{
                      padding: '0.52rem 1rem',
                      borderRadius: '0.6rem',
                      border: 'none',
                      backgroundColor: isDark ? '#0284c7' : 'var(--primary, #0284c7)',
                      color: '#ffffff',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                    }}
                  >
                    <MessageSquare size={14} />
                    <span>Buka Tiket Teratas</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </ErrorBoundary>
  );
};
