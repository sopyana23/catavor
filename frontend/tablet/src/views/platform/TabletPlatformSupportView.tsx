import { normalizeQuickWANumber } from '../../../../shared/whatsapp/quickStoreWhatsApp';
import React from 'react';
import { TICKET_PRIORITY_OPTIONS, TICKET_STATUS_OPTIONS } from '../../utils/tabletPlatformConsoleHelpers';
import { formatTicketCategoryLabel, formatTicketPriorityLabel } from '../../../../shared/admin/humanLabels';
import { resolveTicketMessageCount } from '../../../../shared/support/supportHelpers';
import { ErrorBoundary } from '../../components/ErrorBoundary';
import { SafeImage } from '../../components/SafeImage';
import { TabletCustomSelect } from '../../components/TabletCustomSelect';
import { TabletMasterDetailView } from '../../components/TabletMasterDetailView';
import { TabletSegmentedPagination } from '../../components/TabletSegmentedPagination';
import { AlertCircle, AlertTriangle, Bot, CheckCircle2, Clock, Download, ExternalLink, Eye, FileText, Filter, Image as ImageIcon, LifeBuoy, Lock, Paperclip, Phone, RefreshCw, Search, Send, ShieldCheck, Star, Store as StoreIcon, Tag, User, UserCheck, UserPlus, X, Zap } from 'lucide-react';

export interface TabletPlatformSupportViewProps {
  activePresences: any;
  activeTabletTriageFilter: any;
  assigningTicketId: any;
  canReplySupport: any;
  currentUser: any;
  dynamicTicketCategoryOptions: any;
  dynamicTicketPriorityOptions: any;
  dynamicTicketStatusOptions: any;
  fetchCannedTemplates: any;
  fetchTicketDetail: any;
  fetchTickets: any;
  fileInputRef: any;
  formatSupportDateTime: any;
  getStoreDisplayName: any;
  getStorePlanBadge: any;
  getTicketStatusMeta: any;
  getUserRequesterName: any;
  handleAssignTicket: any;
  handleDownloadAttachment: any;
  handleSendTicketReply: any;
  handleTabletTriageFilterChange: any;
  handleUpdateTicketPriority: any;
  handleUpdateTicketStatus: any;
  handleUploadTicketAttachment: any;
  isInternalNote: any;
  isSendingTicketReply: any;
  isUploadingTicketAttachment: any;
  messagesEndRef: any;
  openDocumentPreview: any;
  resolvedTimeRangeFilter: any;
  selectedTicketId: any;
  setIsInternalNote: any;
  setResolvedTimeRangeFilter: any;
  setSelectedTicketId: any;
  setShowCannedModal: any;
  setSupportSearch: any;
  setTicketAssignedFilter: any;
  setTicketCategoryFilter: any;
  setTicketDetail: any;
  setTicketPriorityFilter: any;
  setTicketReply: any;
  setTicketReplyAttachments: any;
  setTicketSlaFilter: any;
  supportFilter: any;
  supportSearch: any;
  ticketAssignedFilter: any;
  ticketCategoryFilter: any;
  ticketDetail: any;
  ticketDetailsLoading: any;
  ticketPriorityFilter: any;
  ticketReply: any;
  ticketReplyAttachments: any;
  ticketSlaFilter: any;
  tickets: any;
  ticketsLoading: any;
  ticketsMetrics: any;
  ticketsPagination: any;
  isDark?: boolean;
}

export const TabletPlatformSupportView: React.FC<TabletPlatformSupportViewProps> = ({
  activePresences,
  activeTabletTriageFilter,
  assigningTicketId,
  canReplySupport,
  currentUser,
  dynamicTicketCategoryOptions,
  dynamicTicketPriorityOptions,
  dynamicTicketStatusOptions,
  fetchCannedTemplates,
  fetchTicketDetail,
  fetchTickets,
  fileInputRef,
  formatSupportDateTime,
  getStoreDisplayName,
  getStorePlanBadge,
  getTicketStatusMeta,
  getUserRequesterName,
  handleAssignTicket,
  handleDownloadAttachment,
  handleSendTicketReply,
  handleTabletTriageFilterChange,
  handleUpdateTicketPriority,
  handleUpdateTicketStatus,
  handleUploadTicketAttachment,
  isInternalNote,
  isSendingTicketReply,
  isUploadingTicketAttachment,
  messagesEndRef,
  openDocumentPreview,
  resolvedTimeRangeFilter,
  selectedTicketId,
  setIsInternalNote,
  setResolvedTimeRangeFilter,
  setSelectedTicketId,
  setShowCannedModal,
  setSupportSearch,
  setTicketAssignedFilter,
  setTicketCategoryFilter,
  setTicketDetail,
  setTicketPriorityFilter,
  setTicketReply,
  setTicketReplyAttachments,
  setTicketSlaFilter,
  supportFilter,
  supportSearch,
  ticketAssignedFilter,
  ticketCategoryFilter,
  ticketDetail,
  ticketDetailsLoading,
  ticketPriorityFilter,
  ticketReply,
  ticketReplyAttachments,
  ticketSlaFilter,
  tickets,
  ticketsLoading,
  ticketsMetrics,
  ticketsPagination,
  isDark: isDarkProp,
}) => {
  const isDark = typeof isDarkProp === 'boolean'
    ? isDarkProp
    : (typeof document !== 'undefined' ? document.documentElement.getAttribute('data-theme') !== 'admin-light' : true);
  const [showFilters, setShowFilters] = React.useState(false);
  const emText = isDark ? '#34d399' : '#047857';
  const redText = isDark ? '#fca5a5' : '#b91c1c';
  const ambText = isDark ? '#fbbf24' : '#92400e';
  const bluText = isDark ? '#93c5fd' : '#1d4ed8';
  const skyText = isDark ? '#38bdf8' : '#0369a1';
  const advancedFilterCount = [
    ticketCategoryFilter !== 'all',
    ticketPriorityFilter !== 'all',
    ticketSlaFilter !== 'all',
    ticketAssignedFilter !== 'all',
    supportFilter === 'resolved' && resolvedTimeRangeFilter !== '30d',
  ].filter(Boolean).length;
  const hasAnyFilter = activeTabletTriageFilter !== 'all' || advancedFilterCount > 0 || Boolean(supportSearch.trim());
  return (
    (
            <ErrorBoundary sectionName="Pusat Bantuan & Helpdesk CS">
            <TabletMasterDetailView
              title="Tiket Helpdesk CS"
              subtitle={`${ticketsPagination.total_items || tickets.length} antrean tiket`}
              selectedId={selectedTicketId}
              onClearSelection={() => {
                setSelectedTicketId(null);
                setTicketDetail(null);
              }}
              hideHeaderTitle={true}
              masterPane={
                <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
                  {/* Master Pane Header: Clean 2-Row Default + Collapsible Advanced Filters */}
                  <div style={{
                    padding: '0.72rem 0.78rem',
                    borderBottom: '1px solid var(--border-light)',
                    backgroundColor: 'var(--bg-card)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.5rem',
                    flexShrink: 0
                  }}>
                    {/* Row 1: Search + Filter Drawer Toggle */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                        <Search size={14} color="var(--text-muted)" style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                        <input
                          type="text"
                          value={supportSearch}
                          onChange={e => setSupportSearch(e.target.value)}
                          placeholder="Cari tiket, merchant..."
                          style={{
                            width: '100%',
                            minHeight: '44px',
                            padding: '0.45rem 2.35rem 0.45rem 2rem',
                            borderRadius: '0.55rem',
                            border: '1px solid var(--border-light)',
                            backgroundColor: 'var(--bg-deep)',
                            color: 'var(--text-primary)',
                            fontSize: '0.78rem',
                            boxSizing: 'border-box',
                            outline: 'none'
                          }}
                        />
                        {supportSearch && (
                          <button
                            type="button"
                            aria-label="Bersihkan pencarian tiket"
                            onClick={() => setSupportSearch('')}
                            style={{
                              position: 'absolute',
                              right: '0.1rem',
                              top: '50%',
                              transform: 'translateY(-50%)',
                              background: 'none',
                              border: 'none',
                              color: 'var(--text-muted)',
                              cursor: 'pointer',
                              minWidth: '40px',
                              minHeight: '44px',
                              padding: 0,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}
                          >
                            <X size={13} />
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        aria-label="Filter lanjutan tiket"
                        aria-expanded={showFilters}
                        onClick={() => setShowFilters(v => !v)}
                        style={{
                          minWidth: '44px',
                          minHeight: '44px',
                          padding: advancedFilterCount > 0 ? '0 0.6rem' : 0,
                          borderRadius: '0.55rem',
                          border: `1px solid ${(showFilters || advancedFilterCount > 0) ? 'var(--primary)' : 'var(--border-light)'}`,
                          backgroundColor: (showFilters || advancedFilterCount > 0) ? 'rgba(59, 130, 246, 0.14)' : 'var(--bg-deep)',
                          color: (showFilters || advancedFilterCount > 0) ? 'var(--primary)' : 'var(--text-muted)',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.28rem',
                          flexShrink: 0,
                          fontSize: '0.72rem',
                          fontWeight: 800,
                        }}
                      >
                        <Filter size={15} />
                        {advancedFilterCount > 0 && <span>{advancedFilterCount}</span>}
                      </button>
                    </div>

                    {/* Row 2: Full-width Primary Status Select (Zero Wrapping inside 265px Pane) */}
                    <TabletCustomSelect
                      value={activeTabletTriageFilter}
                      onChange={handleTabletTriageFilterChange}
                      options={dynamicTicketStatusOptions}
                      variant="compact"
                      icon={<Filter size={13} />}
                      style={{ width: '100%' }}
                      triggerStyle={{
                        minHeight: '44px',
                        fontSize: '0.75rem',
                        padding: '0.25rem 0.65rem',
                        color: activeTabletTriageFilter !== 'all' ? 'var(--primary)' : undefined
                      }}
                      menuWidth={245}
                      ariaLabel="Filter Status Tiket"
                    />

                    {/* Collapsible Advanced Filter Drawer */}
                    {(showFilters || advancedFilterCount > 0) && (
                      <div style={{
                        padding: '0.6rem',
                        borderRadius: '0.6rem',
                        backgroundColor: 'var(--bg-deep)',
                        border: '1px solid var(--border-light)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.45rem'
                      }}>
                        <TabletCustomSelect
                          value={ticketCategoryFilter}
                          onChange={(val) => setTicketCategoryFilter(val)}
                          options={dynamicTicketCategoryOptions}
                          variant="compact"
                          icon={<Tag size={13} />}
                          style={{ width: '100%' }}
                          triggerStyle={{
                            minHeight: '44px',
                            fontSize: '0.73rem',
                            padding: '0.25rem 0.6rem',
                            color: ticketCategoryFilter !== 'all' ? 'var(--primary)' : undefined
                          }}
                          menuWidth={240}
                          ariaLabel="Filter Kategori Tiket"
                        />

                        <TabletCustomSelect
                          value={ticketPriorityFilter}
                          onChange={(val) => setTicketPriorityFilter(val)}
                          options={dynamicTicketPriorityOptions}
                          variant="compact"
                          icon={<AlertCircle size={13} />}
                          style={{ width: '100%' }}
                          triggerStyle={{
                            minHeight: '44px',
                            fontSize: '0.73rem',
                            padding: '0.25rem 0.6rem',
                            color: ticketPriorityFilter === 'urgent' ? redText : (ticketPriorityFilter !== 'all' ? 'var(--primary)' : undefined)
                          }}
                          menuWidth={220}
                          ariaLabel="Filter Prioritas Tiket"
                        />

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                          <button
                            type="button"
                            onClick={() => setTicketSlaFilter((prev: any) => prev === 'breached' ? 'all' : 'breached')}
                            style={{
                              minHeight: '44px',
                              padding: '0.25rem 0.6rem',
                              borderRadius: '0.5rem',
                              fontSize: '0.71rem',
                              fontWeight: 700,
                              backgroundColor: ticketSlaFilter === 'breached' ? 'rgba(239, 68, 68, 0.15)' : 'var(--bg-card)',
                              color: ticketSlaFilter === 'breached' ? redText : 'var(--text-muted)',
                              border: `1px solid ${ticketSlaFilter === 'breached' ? redText : 'var(--border-light)'}`,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              flex: '1 1 auto',
                              justifyContent: 'center'
                            }}
                          >
                            <Clock size={12} />
                            <span>SLA Lewat</span>
                            {(ticketsMetrics?.sla_breached ?? 0) > 0 && (
                              <span style={{ fontWeight: 800 }}>({ticketsMetrics?.sla_breached})</span>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setTicketAssignedFilter((prev: any) => prev === 'me' ? 'all' : 'me')}
                            style={{
                              minHeight: '44px',
                              padding: '0.25rem 0.6rem',
                              borderRadius: '0.5rem',
                              fontSize: '0.71rem',
                              fontWeight: 700,
                              backgroundColor: ticketAssignedFilter === 'me' ? 'rgba(59, 130, 246, 0.16)' : 'var(--bg-card)',
                              color: ticketAssignedFilter === 'me' ? bluText : 'var(--text-muted)',
                              border: `1px solid ${ticketAssignedFilter === 'me' ? bluText : 'var(--border-light)'}`,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              flex: '1 1 auto',
                              justifyContent: 'center'
                            }}
                          >
                            <UserCheck size={12} />
                            <span>Tiket Saya</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setTicketAssignedFilter((prev: any) => prev === 'unassigned' ? 'all' : 'unassigned')}
                            style={{
                              minHeight: '44px',
                              padding: '0.25rem 0.6rem',
                              borderRadius: '0.5rem',
                              fontSize: '0.71rem',
                              fontWeight: 700,
                              backgroundColor: ticketAssignedFilter === 'unassigned' ? 'rgba(245, 158, 11, 0.16)' : 'var(--bg-card)',
                              color: ticketAssignedFilter === 'unassigned' ? ambText : 'var(--text-muted)',
                              border: `1px solid ${ticketAssignedFilter === 'unassigned' ? ambText : 'var(--border-light)'}`,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              flex: '1 1 auto',
                              justifyContent: 'center'
                            }}
                          >
                            <UserPlus size={12} />
                            <span>Belum Ditugaskan</span>
                          </button>
                        </div>

                        {supportFilter === 'resolved' && (
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.28rem' }}>
                            {(['30d', '90d', 'all'] as const).map(tr => (
                              <button
                                key={tr}
                                type="button"
                                onClick={() => setResolvedTimeRangeFilter(tr)}
                                style={{
                                  minHeight: '44px',
                                  padding: '0.2rem 0.35rem',
                                  borderRadius: '0.45rem',
                                  fontSize: '0.7rem',
                                  fontWeight: 700,
                                  backgroundColor: resolvedTimeRangeFilter === tr ? 'rgba(16, 185, 129, 0.15)' : 'var(--bg-card)',
                                  color: resolvedTimeRangeFilter === tr ? emText : 'var(--text-muted)',
                                  border: `1px solid ${resolvedTimeRangeFilter === tr ? emText : 'var(--border-light)'}`,
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {tr === '30d' ? '30 Hari' : tr === '90d' ? '90 Hari' : 'Semua'}
                              </button>
                            ))}
                          </div>
                        )}

                        {hasAnyFilter && (
                          <button
                            type="button"
                            onClick={() => {
                              handleTabletTriageFilterChange('all');
                              setTicketCategoryFilter('all');
                              setTicketPriorityFilter('all');
                              setTicketSlaFilter('all');
                              setTicketAssignedFilter('all');
                              setSupportSearch('');
                            }}
                            style={{
                              minHeight: '44px',
                              width: '100%',
                              borderRadius: '0.5rem',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              backgroundColor: 'var(--bg-card)',
                              color: 'var(--text-muted)',
                              border: '1px solid var(--border-light)',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.3rem',
                            }}
                          >
                            <X size={12} />
                            <span>Reset Semua Filter</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Tickets Master List */}
                  <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    {ticketsLoading ? (
                      <div style={{ padding: '3rem 1rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                        <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 0.5rem', display: 'block', color: 'var(--primary)' }} />
                        <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>Memuat antrean tiket bantuan...</div>
                      </div>
                    ) : tickets.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: 'var(--text-muted)' }}>
                        <LifeBuoy size={40} color="var(--primary)" style={{ margin: '0 auto 0.65rem', display: 'block', opacity: 0.8 }} />
                        <div style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)' }}>Tidak Ada Tiket</div>
                        <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', margin: '0.25rem 0 0' }}>
                          Tidak ada tiket bantuan yang cocok dengan kriteria filter saat ini.
                        </p>
                      </div>
                    ) : (
                      tickets.map((t: any) => {
                        const isSelected = selectedTicketId === t.id;
                        const isUnread = t.status === 'open' || t.status === 'waiting_agent';
                        const statusMeta = getTicketStatusMeta(t.status);
                        const storeName = getStoreDisplayName(t);
                        const planBadge = getStorePlanBadge(t);
                        const msgs = Array.isArray(t.messages) ? t.messages : [];
                        const lastMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;
                        const messageCount = resolveTicketMessageCount(t);
                        const lastSenderName = lastMsg
                          ? (lastMsg.sender_type === 'system'
                            ? 'Sistem Catavor'
                            : lastMsg.sender_type === 'user'
                              ? (lastMsg.sender_name || 'Merchant')
                              : (lastMsg.sender_name || 'Staf CS'))
                          : '';

                        return (
                          <div
                            key={t.id}
                            onClick={() => fetchTicketDetail(t.id)}
                            style={{
                              padding: '0.72rem 0.78rem',
                              borderRadius: '0.72rem',
                              backgroundColor: isSelected ? 'rgba(59, 130, 246, 0.11)' : 'var(--bg-card)',
                              border: `1.5px solid ${isSelected ? 'var(--primary)' : isUnread ? 'rgba(6, 182, 212, 0.55)' : 'var(--border-light)'}`,
                              cursor: 'pointer',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.38rem',
                              transition: 'border-color 0.15s ease, background-color 0.15s ease',
                            }}
                          >
                            {/* Row 1: Ticket Number & Status Badge */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', minWidth: 0 }}>
                                {isUnread && (
                                  <span style={{
                                    width: '6px',
                                    height: '6px',
                                    borderRadius: '50%',
                                    backgroundColor: statusMeta.color,
                                    flexShrink: 0
                                  }} />
                                )}
                                <span style={{
                                  fontSize: '0.68rem',
                                  fontWeight: 800,
                                  color: t.priority === 'urgent' ? redText : 'var(--primary)',
                                  fontFamily: 'monospace',
                                  whiteSpace: 'nowrap',
                                }}>
                                  {t.ticket_number || `#TCK-${t.id}`}
                                </span>
                                {t.priority === 'urgent' && (
                                  <span style={{ fontSize: '0.58rem', fontWeight: 800, color: redText }}>
                                    URGENT
                                  </span>
                                )}
                              </div>

                              <span style={{
                                padding: '0.12rem 0.44rem',
                                borderRadius: '999px',
                                fontSize: '0.61rem',
                                fontWeight: 800,
                                backgroundColor: statusMeta.bg,
                                color: statusMeta.color,
                                border: `1px solid ${statusMeta.border}`,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.24rem',
                                whiteSpace: 'nowrap',
                                flexShrink: 0
                              }}>
                                <span style={{ width: '4px', height: '4px', borderRadius: '50%', backgroundColor: statusMeta.color }} />
                                {statusMeta.shortLabel || statusMeta.label}
                              </span>
                            </div>

                            {/* Row 2: Subject + Calm Store Label */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.16rem' }}>
                              <div style={{
                                fontSize: '0.8rem',
                                fontWeight: isUnread || isSelected ? 800 : 700,
                                color: 'var(--text-primary)',
                                lineHeight: 1.32,
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden'
                              }}>
                                {t.subject || 'Pertanyaan Layanan'}
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.68rem', color: 'var(--text-muted)', minWidth: 0 }}>
                                <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {storeName}
                                </span>
                                {planBadge && planBadge !== 'FREE' && (
                                  <span style={{
                                    fontSize: '0.54rem',
                                    fontWeight: 800,
                                    padding: '0.04rem 0.3rem',
                                    borderRadius: '4px',
                                    backgroundColor: ['ENTERPRISE', 'PRO BISNIS'].includes(planBadge) ? 'rgba(245, 158, 11, 0.15)' : 'rgba(2, 132, 199, 0.15)',
                                    color: ['ENTERPRISE', 'PRO BISNIS'].includes(planBadge) ? ambText : skyText,
                                    flexShrink: 0,
                                  }}>
                                    {planBadge}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Row 3: Clean Borderless 1-Line Message Snippet */}
                            {lastMsg && (
                              <p style={{
                                margin: 0,
                                fontSize: '0.7rem',
                                color: 'var(--text-muted)',
                                lineHeight: 1.3,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                              }}>
                                <strong style={{ color: 'var(--text-primary)' }}>{lastSenderName}: </strong>
                                {lastMsg.message || 'Lampiran Berkas'}
                              </p>
                            )}

                            {/* Row 4: Quiet Footer */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem', paddingTop: '0.22rem', borderTop: '1px dashed var(--border-light)', fontSize: '0.63rem', color: 'var(--text-muted)' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.28rem', minWidth: 0, overflow: 'hidden' }}>
                                <span style={{ whiteSpace: 'nowrap' }}>{formatSupportDateTime(t.created_at)}</span>
                                {t.assigned_agent_id && (
                                  <span style={{ color: emText, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    &bull; {t.assigned_agent?.name || `Agen #${t.assigned_agent_id}`}
                                  </span>
                                )}
                              </div>
                              <span style={{ fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0 }}>
                                {messageCount} pesan
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Bottom Pagination Control */}
                  <TabletSegmentedPagination
                    currentPage={ticketsPagination.page}
                    totalPages={ticketsPagination.total_pages}
                    totalRecords={ticketsPagination.total_items}
                    pageSize={ticketsPagination.limit}
                    isLoading={ticketsLoading}
                    onPageChange={(newPage) => {
                      fetchTickets(newPage);
                    }}
                  />
                </div>
              }
              detailPane={
                !ticketDetail ? (
                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: '100%',
                    padding: '2.5rem',
                    textAlign: 'center',
                    color: 'var(--text-muted)'
                  }}>
                    <LifeBuoy size={48} color="var(--primary)" style={{ marginBottom: '1rem', opacity: 0.8 }} />
                    <h4 style={{ fontSize: '1.05rem', fontWeight: 800, margin: '0 0 0.5rem 0', color: 'var(--text-primary)' }}>
                      Pusat Bantuan CS Catavor
                    </h4>
                    <p style={{ fontSize: '0.85rem', maxWidth: '360px', lineHeight: 1.5, margin: 0 }}>
                      Pilih salah satu tiket dari antrean di samping untuk melihat riwayat percakapan lengkap, rincian pelapor, dan mengirim respon bantuan.
                    </p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
                    {/* Detail Header — Sleek, Uncluttered, 3-Row Ergonomic Control */}
                    <div style={{
                      padding: '0.85rem 1.1rem',
                      borderBottom: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-card)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.52rem',
                      flexShrink: 0
                    }}>
                      {/* Agent Collision Warning Banner */}
                      {activePresences.filter((p: any) => (p.admin_id ?? p.user_id) !== currentUser?.id).length > 0 && (
                        <div style={{
                          padding: '0.45rem 0.72rem',
                          borderRadius: '0.55rem',
                          backgroundColor: 'rgba(239, 68, 68, 0.1)',
                          border: '1px solid rgba(239, 68, 68, 0.3)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                          color: redText,
                          fontSize: '0.72rem',
                          fontWeight: 700
                        }}>
                          <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                          <span>
                            <strong>{activePresences.filter((p: any) => (p.admin_id ?? p.user_id) !== currentUser?.id).map((p: any) => p.admin_name).join(', ')}</strong> juga membuka tiket ini
                            {activePresences.filter((p: any) => (p.admin_id ?? p.user_id) !== currentUser?.id).some((p: any) => p.is_typing) ? ' dan sedang mengetik...' : '.'}
                          </span>
                        </div>
                      )}

                      {/* Header Row 1: Ticket Code + Time + Quick Merchant Links */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0, flexWrap: 'wrap' }}>
                          <span style={{
                            fontSize: '0.7rem',
                            fontWeight: 800,
                            color: 'var(--primary)',
                            fontFamily: 'monospace',
                            backgroundColor: 'rgba(59, 130, 246, 0.1)',
                            padding: '0.14rem 0.45rem',
                            borderRadius: '4px',
                            border: '1px solid rgba(59, 130, 246, 0.25)',
                          }}>
                            {ticketDetail.ticket_number || `#TCK-${ticketDetail.id}`}
                          </span>
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                            {formatSupportDateTime(ticketDetail.created_at)}
                          </span>
                        </div>

                        {(ticketDetail.user_phone || ticketDetail.store_slug || ticketDetail.store?.slug) && (
                          <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center', flexShrink: 0 }}>
                            {ticketDetail.user_phone && (
                              <a
                                href={`https://wa.me/${normalizeQuickWANumber(ticketDetail.user_phone)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.28rem',
                                  fontSize: '0.72rem',
                                  color: emText,
                                  fontWeight: 700,
                                  textDecoration: 'none',
                                  padding: '0.2rem 0.45rem',
                                  borderRadius: '0.45rem',
                                  backgroundColor: 'rgba(16, 185, 129, 0.1)',
                                }}
                              >
                                <Phone size={12} />
                                <span>WA</span>
                              </a>
                            )}
                            {(ticketDetail.store_slug || ticketDetail.store?.slug) && (
                              <a
                                href={`/${ticketDetail.store_slug || ticketDetail.store?.slug}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.28rem',
                                  fontSize: '0.72rem',
                                  color: 'var(--primary)',
                                  fontWeight: 700,
                                  textDecoration: 'none',
                                  padding: '0.2rem 0.45rem',
                                  borderRadius: '0.45rem',
                                  backgroundColor: 'rgba(59, 130, 246, 0.1)',
                                }}
                              >
                                <ExternalLink size={12} />
                                <span>Katalog</span>
                              </a>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Header Row 2: Subject */}
                      <h3 style={{ margin: 0, fontSize: '1.04rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.32, wordBreak: 'break-word' }}>
                        {ticketDetail.subject || 'Pertanyaan Layanan'}
                      </h3>

                      {/* Header Row 3: Calm Single-Line Inline Metadata */}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.42rem', alignItems: 'center', fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem', fontWeight: 700, color: skyText }}>
                          <StoreIcon size={12} />
                          <span>{getStoreDisplayName(ticketDetail)}</span>
                          <span style={{
                            fontSize: '0.54rem',
                            padding: '0.05rem 0.3rem',
                            borderRadius: '4px',
                            backgroundColor: ['ENTERPRISE', 'PRO BISNIS'].includes(getStorePlanBadge(ticketDetail)) ? '#b45309' : ['PRO', 'PRO STARTER'].includes(getStorePlanBadge(ticketDetail)) ? '#0369a1' : '#475569',
                            color: '#ffffff',
                            fontWeight: 800
                          }}>
                            {getStorePlanBadge(ticketDetail)}
                          </span>
                        </span>

                        <span>&bull;</span>

                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.24rem' }}>
                          <User size={11} />
                          <strong style={{ color: 'var(--text-primary)' }}>{getUserRequesterName(ticketDetail)}</strong>
                          {(ticketDetail.user?.email || ticketDetail.user_email) && (
                            <span style={{ fontSize: '0.66rem' }}>
                              ({ticketDetail.user?.email || ticketDetail.user_email})
                            </span>
                          )}
                        </span>

                        <span>&bull;</span>
                        <span>
                          {formatTicketCategoryLabel(ticketDetail.category)}
                        </span>

                        {ticketDetail.sla_due_at && (
                          <>
                            <span>&bull;</span>
                            <span style={{ fontWeight: 700, color: ticketDetail.sla_breached ? redText : (ticketDetail.first_response_at ? emText : skyText) }}>
                              {ticketDetail.sla_breached ? 'SLA Terlewat' : (ticketDetail.first_response_at ? 'SLA Terpenuhi' : 'SLA Berjalan')}
                            </span>
                          </>
                        )}

                        {ticketDetail.rating && (
                          <>
                            <span>&bull;</span>
                            <span title={ticketDetail.rating_comment || 'CSAT Merchant'} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', fontWeight: 800, color: ambText }}>
                              <Star size={11} fill={ambText} color={ambText} />
                              <span>{ticketDetail.rating}/5</span>
                            </span>
                          </>
                        )}
                      </div>

                      {/* Header Row 4: Sleek Single-Row Controls (Status + Priority + Claim/Release) */}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.42rem', alignItems: 'center' }}>
                        {canReplySupport ? (
                          <>
                            <TabletCustomSelect
                              value={ticketDetail.status || 'open'}
                              onChange={(val) => {
                                if (val === 'resolved' && ticketDetail.status === 'resolved') return;
                                handleUpdateTicketStatus(val);
                              }}
                              options={TICKET_STATUS_OPTIONS.map((opt) =>
                                opt.value === 'resolved' && ticketDetail.status === 'resolved'
                                  ? { ...opt, disabled: true, description: 'Tiket sudah berstatus Selesai' }
                                  : opt
                              )}
                              variant="compact"
                              triggerStyle={{
                                minHeight: '44px',
                                minWidth: '130px',
                                fontSize: '0.73rem',
                                padding: '0.2rem 0.55rem'
                              }}
                              menuWidth={230}
                              ariaLabel="Perbarui Status Tiket"
                            />

                            <TabletCustomSelect
                              value={ticketDetail.priority || 'medium'}
                              onChange={(val) => handleUpdateTicketPriority(ticketDetail.id, val)}
                              options={TICKET_PRIORITY_OPTIONS}
                              variant="compact"
                              triggerStyle={{
                                minHeight: '44px',
                                minWidth: '120px',
                                fontSize: '0.73rem',
                                padding: '0.2rem 0.55rem',
                                color: ticketDetail.priority === 'urgent' ? redText : undefined
                              }}
                              menuWidth={215}
                              ariaLabel="Perbarui Prioritas Tiket"
                            />
                          </>
                        ) : (
                          <>
                            <span style={{ padding: '0.22rem 0.55rem', borderRadius: '0.45rem', fontSize: '0.7rem', fontWeight: 700, backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', color: 'var(--text-secondary)' }}>
                              {getTicketStatusMeta(ticketDetail.status).label}
                            </span>
                            <span style={{ padding: '0.22rem 0.55rem', borderRadius: '0.45rem', fontSize: '0.7rem', fontWeight: 700, backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', color: ticketDetail.priority === 'urgent' ? redText : 'var(--text-secondary)' }}>
                              Prioritas: {formatTicketPriorityLabel(ticketDetail.priority)}
                            </span>
                          </>
                        )}

                        {(() => {
                          const assignedId = ticketDetail.assigned_agent_id;
                          const assignedName = ticketDetail.assigned_agent?.name || (assignedId ? `Agen #${assignedId}` : '');
                          const isAssignedToMe = Boolean(assignedId && currentUser?.id && Number(assignedId) === Number(currentUser.id));
                          return (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.38rem', marginLeft: 'auto', flexWrap: 'wrap' }}>
                              {assignedId && (
                                <span style={{ fontSize: '0.69rem', fontWeight: 700, color: emText, display: 'inline-flex', alignItems: 'center', gap: '0.24rem' }}>
                                  <UserCheck size={12} />
                                  <span>{isAssignedToMe ? 'Ditangani Anda' : `PIC: ${assignedName}`}</span>
                                </span>
                              )}
                              {canReplySupport && (
                                <button
                                  type="button"
                                  disabled={assigningTicketId === Number(ticketDetail.id)}
                                  onClick={() =>
                                    handleAssignTicket(
                                      Number(ticketDetail.id),
                                      isAssignedToMe ? { assigned_agent_id: 0 } : { self: true }
                                    )
                                  }
                                  style={{
                                    minHeight: '44px',
                                    padding: '0.25rem 0.75rem',
                                    borderRadius: '0.5rem',
                                    fontSize: '0.73rem',
                                    fontWeight: 700,
                                    border: `1px solid ${isAssignedToMe ? 'rgba(239, 68, 68, 0.35)' : 'rgba(59, 130, 246, 0.38)'}`,
                                    backgroundColor: isAssignedToMe ? 'rgba(239, 68, 68, 0.1)' : 'rgba(59, 130, 246, 0.14)',
                                    color: isAssignedToMe ? redText : bluText,
                                    cursor: assigningTicketId === Number(ticketDetail.id) ? 'wait' : 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.3rem',
                                  }}
                                >
                                  <UserPlus size={13} />
                                  <span>{isAssignedToMe ? 'Lepas PIC' : 'Klaim Tiket'}</span>
                                </button>
                              )}
                            </div>
                          );
                        })()}
                      </div>

                      {/* Optional CSAT Quote Strip (Only if user left a comment) */}
                      {ticketDetail.rating && ticketDetail.rating_comment && (
                        <div style={{
                          padding: '0.42rem 0.68rem',
                          borderRadius: '0.5rem',
                          backgroundColor: 'rgba(245, 158, 11, 0.08)',
                          border: '1px solid rgba(245, 158, 11, 0.25)',
                          fontSize: '0.71rem',
                          color: 'var(--text-muted)',
                          fontStyle: 'italic'
                        }}>
                          <strong style={{ color: ambText, fontStyle: 'normal' }}>Ulasan Merchant:</strong> &ldquo;{ticketDetail.rating_comment}&rdquo;
                        </div>
                      )}

                      {/* Two-Stage Lifecycle Grace Period & Locked Banners */}
                      {ticketDetail.status === 'resolved' && (
                        <div style={{
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'rgba(16, 185, 129, 0.08)',
                          border: '1px solid rgba(16, 185, 129, 0.3)',
                          color: emText,
                          fontSize: '0.74rem',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.35rem'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 800 }}>
                            <CheckCircle2 size={14} color={emText} />
                            <span>Tiket Terselesaikan (Masa Sanggah 7 Hari)</span>
                          </div>
                          <p style={{ margin: 0, fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                            Tiket akan otomatis ditutup permanen (Read-Only) jika tidak ada balasan lebih lanjut dari merchant.
                          </p>
                          {canReplySupport && (
                          <div style={{ display: 'flex', gap: '0.45rem', marginTop: '0.15rem' }}>
                            <button
                              type="button"
                              onClick={() => handleUpdateTicketStatus('closed')}
                              style={{
                                minHeight: '44px',
                                padding: '0.35rem 0.75rem',
                                borderRadius: '0.45rem',
                                backgroundColor: 'rgba(100, 116, 139, 0.15)',
                                border: '1px solid var(--border-light)',
                                color: 'var(--text-primary)',
                                fontSize: '0.72rem',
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
                              onClick={() => handleUpdateTicketStatus('in_progress')}
                              style={{
                                minHeight: '44px',
                                padding: '0.35rem 0.75rem',
                                borderRadius: '0.45rem',
                                backgroundColor: 'transparent',
                                border: '1px solid var(--border-light)',
                                color: 'var(--text-muted)',
                                fontSize: '0.72rem',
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

                      {ticketDetail.status === 'closed' && (
                        <div style={{
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'rgba(100, 116, 139, 0.1)',
                          border: '1px solid var(--border-light)',
                          color: 'var(--text-muted)',
                          fontSize: '0.74rem',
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
                            onClick={() => handleUpdateTicketStatus('in_progress')}
                            style={{
                              minHeight: '44px',
                              padding: '0.25rem 0.75rem',
                              borderRadius: '0.45rem',
                              backgroundColor: 'rgba(59, 130, 246, 0.15)',
                              border: '1px solid rgba(59, 130, 246, 0.3)',
                              color: 'var(--primary)',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              cursor: 'pointer',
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

                    {/* Messages Thread Stream */}
                    <div style={{
                      flex: 1,
                      minHeight: 0,
                      overflowY: 'auto',
                      WebkitOverflowScrolling: 'touch',
                      overscrollBehavior: 'contain',
                      padding: '1.25rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.85rem'
                    }}>
                      {ticketDetailsLoading ? (
                        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                          <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 0.5rem', display: 'block', color: 'var(--primary)' }} />
                          <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>Memuat percakapan tiket...</div>
                        </div>
                      ) : (() => {
                        const allMessages: any[] = ticketDetail.messages || ticketDetail.replies || [];
                        if (allMessages.length === 0 && !ticketDetail.description && !ticketDetail.message) {
                          return (
                            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                              Belum ada riwayat pesan dalam tiket ini.
                            </div>
                          );
                        }

                        // Combine initial inquiry into list if not already in allMessages
                        const displayMessages: any[] = [...allMessages];
                        if (displayMessages.length === 0 && (ticketDetail.description || ticketDetail.message)) {
                          displayMessages.push({
                            id: 0,
                            sender_type: 'user',
                            sender: ticketDetail.user,
                            message: ticketDetail.description || ticketDetail.message,
                            created_at: ticketDetail.created_at,
                            attachments: ticketDetail.attachments || []
                          });
                        }

                        const firstUnreadIdx = displayMessages.findIndex((m: any) => m.sender_type === 'user' && !m.read_at);

                        return (
                          <>
                            {displayMessages.map((msg: any, idx: number) => {
                              const isStaff = msg.sender_type === 'agent' || msg.is_admin || msg.is_staff || msg.sender_role === 'staff' || (msg.user_id && msg.user_id !== ticketDetail.user_id);
                              const isInternal = msg.is_internal_note;
                              const isSystemBot = msg.sender_type === 'system';
                              const showUnreadDivider = firstUnreadIdx > 0 && idx === firstUnreadIdx;

                              return (
                                <React.Fragment key={msg.id || idx}>
                                  {showUnreadDivider && (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0.5rem 0' }}>
                                      <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--primary)', opacity: 0.3 }} />
                                      <span style={{
                                        fontSize: '0.65rem',
                                        fontWeight: 800,
                                        color: 'var(--primary)',
                                        backgroundColor: 'rgba(59, 130, 246, 0.1)',
                                        padding: '0.15rem 0.55rem',
                                        borderRadius: '999px',
                                        border: '1px solid rgba(59, 130, 246, 0.3)'
                                      }}>
                                        Pesan Baru Belum Terbaca
                                      </span>
                                      <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--primary)', opacity: 0.3 }} />
                                    </div>
                                  )}

                                  {isSystemBot ? (
                                    <div style={{
                                      padding: '0.85rem 1rem',
                                      borderRadius: '0.85rem',
                                      backgroundColor: 'rgba(59, 130, 246, 0.06)',
                                      border: '1px solid rgba(59, 130, 246, 0.2)',
                                      maxWidth: '92%',
                                      alignSelf: 'center',
                                      width: '100%',
                                      boxSizing: 'border-box'
                                    }}>
                                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                          <Bot size={14} color="var(--primary)" />
                                          <strong style={{ fontSize: '0.74rem', color: 'var(--primary)', fontWeight: 800 }}>
                                            Sistem Otomatis Catavor
                                          </strong>
                                        </div>
                                        <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>
                                          {formatSupportDateTime(msg.created_at)}
                                        </span>
                                      </div>
                                      <p style={{ margin: 0, fontSize: '0.82rem', lineHeight: 1.5, color: 'var(--text-primary)', whiteSpace: 'pre-wrap' }}>
                                        {msg.message || msg.content}
                                      </p>
                                    </div>
                                  ) : isInternal ? (
                                    <div style={{
                                      padding: '0.85rem 1rem',
                                      borderRadius: '0.85rem',
                                      backgroundColor: 'rgba(245, 158, 11, 0.08)',
                                      border: '1px dashed rgba(245, 158, 11, 0.45)',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      gap: '0.3rem',
                                      maxWidth: '92%',
                                      alignSelf: 'center',
                                      width: '100%',
                                      boxSizing: 'border-box'
                                    }}>
                                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span style={{ fontSize: '0.7rem', fontWeight: 800, color: ambText, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                          <Lock size={12} /> CATATAN INTERNAL CS (Hanya Terlihat Oleh Tim Admin)
                                        </span>
                                        <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>
                                          {formatSupportDateTime(msg.created_at)}
                                        </span>
                                      </div>
                                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                        Oleh: {msg.sender?.name || 'Staf Admin'}
                                      </div>
                                      {(msg.message || msg.content) ? (
                                        <p style={{ margin: 0, fontSize: '0.82rem', lineHeight: 1.5, color: 'var(--text-primary)', whiteSpace: 'pre-wrap' }}>
                                          {msg.message || msg.content}
                                        </p>
                                      ) : null}
                                      {Array.isArray(msg.attachments) && msg.attachments.length > 0 && (
                                        <div style={{ marginTop: '0.5rem', paddingTop: '0.45rem', borderTop: '1px dashed rgba(245, 158, 11, 0.3)', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                                          <div style={{ fontSize: '0.67rem', fontWeight: 700, color: ambText, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                            <Paperclip size={11} /> {msg.attachments.length} Lampiran Internal:
                                          </div>
                                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                                            {msg.attachments.map((att: any, aIdx: number) => {
                                              const isPdf = (att.file_type || '').includes('pdf') || (att.file_name || '').toLowerCase().endsWith('.pdf') || (att.file_url || '').toLowerCase().endsWith('.pdf');
                                              return (
                                                <div key={aIdx} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.4rem 0.6rem', borderRadius: '0.55rem', backgroundColor: 'var(--bg-card)', border: '1px solid rgba(245, 158, 11, 0.35)', fontSize: '0.74rem' }}>
                                                  {isPdf ? <FileText size={14} color={redText} /> : <ImageIcon size={14} color={ambText} />}
                                                  <span style={{ maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 700 }}>{att.file_name || 'Lampiran'}</span>
                                                  <button type="button" onClick={(e) => { e.stopPropagation(); openDocumentPreview(att); }} style={{ minHeight: '44px', padding: '0 0.65rem', borderRadius: '0.45rem', border: 'none', backgroundColor: '#0369a1', color: '#ffffff', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}>Preview</button>
                                                  <button type="button" onClick={(e) => handleDownloadAttachment(att, e)} style={{ minHeight: '44px', padding: '0 0.65rem', borderRadius: '0.45rem', border: '1px solid var(--border-light)', backgroundColor: 'transparent', color: 'var(--text-primary)', fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer' }}>Unduh</button>
                                                </div>
                                              );
                                            })}
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <div style={{
                                      display: 'flex',
                                      flexDirection: 'column',
                                      alignItems: isStaff ? 'flex-end' : 'flex-start',
                                      maxWidth: '100%'
                                    }}>
                                      <div style={{
                                        maxWidth: '85%',
                                        minWidth: '220px',
                                        padding: '0.85rem 1.1rem',
                                        borderRadius: isStaff ? '1rem 1rem 0.25rem 1rem' : '1rem 1rem 1rem 0.25rem',
                                        backgroundColor: isStaff ? 'rgba(59, 130, 246, 0.12)' : 'var(--bg-deep)',
                                        border: `1px solid ${isStaff ? 'rgba(59, 130, 246, 0.3)' : 'var(--border-light)'}`,
                                        color: 'var(--text-primary)',
                                        boxSizing: 'border-box'
                                      }}>
                                        {/* Bubble Header */}
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBottom: '0.35rem' }}>
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                            {isStaff ? (
                                              <ShieldCheck size={13} color="var(--primary)" />
                                            ) : (
                                              <StoreIcon size={13} color="var(--text-muted)" />
                                            )}
                                            <strong style={{ fontSize: '0.74rem', color: isStaff ? 'var(--primary)' : 'var(--text-primary)', fontWeight: 800 }}>
                                              {isStaff ? (msg.sender?.name || 'Staf CS Catavor') : getStoreDisplayName(ticketDetail)}
                                            </strong>
                                          </div>
                                          <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', flexShrink: 0 }}>
                                            {formatSupportDateTime(msg.created_at)}
                                          </span>
                                        </div>

                                        {/* Message text */}
                                        {msg.message || msg.content ? (
                                          <p style={{ margin: 0, fontSize: '0.84rem', lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                                            {msg.message || msg.content}
                                          </p>
                                        ) : null}

                                        {/* Attached Files & Documents */}
                                        {msg.attachments && msg.attachments.length > 0 && (
                                          <div style={{
                                            marginTop: (msg.message || msg.content) ? '0.6rem' : '0.2rem',
                                            paddingTop: (msg.message || msg.content) ? '0.5rem' : '0',
                                            borderTop: (msg.message || msg.content) ? '1px solid var(--border-light)' : 'none'
                                          }}>
                                            <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                              <Paperclip size={11} color="var(--primary)" /> {msg.attachments.length} Lampiran Berkas:
                                            </div>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                                              {msg.attachments.map((att: any, aIdx: number) => {
                                                const isPdf = (att.file_type || '').includes('pdf') ||
                                                  (att.file_name || '').toLowerCase().endsWith('.pdf') ||
                                                  (att.file_url || '').toLowerCase().endsWith('.pdf');

                                                return (
                                                  <div
                                                    key={aIdx}
                                                    role="button"
                                                    tabIndex={0}
                                                    style={{
                                                      display: 'flex',
                                                      flexDirection: 'column',
                                                      gap: '0.55rem',
                                                      padding: '0.75rem 0.85rem',
                                                      borderRadius: '0.8rem',
                                                      backgroundColor: 'var(--bg-card)',
                                                      border: '1px solid var(--border-light)',
                                                      color: 'var(--text-primary)',
                                                      minWidth: '220px',
                                                      maxWidth: '340px',
                                                      width: '100%',
                                                      boxSizing: 'border-box'
                                                    }}
                                                  >
                                                    {/* File Info Header (Clickable for preview) */}
                                                    <div
                                                      onClick={() => openDocumentPreview(att)}
                                                      style={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: '0.65rem',
                                                        cursor: 'pointer',
                                                        width: '100%'
                                                      }}
                                                      title="Klik untuk pratinjau berkas lampiran"
                                                    >
                                                      <div style={{
                                                        width: '38px',
                                                        height: '38px',
                                                        borderRadius: '0.5rem',
                                                        backgroundColor: isPdf ? 'rgba(239, 68, 68, 0.12)' : 'rgba(14, 165, 233, 0.12)',
                                                        border: `1px solid ${isPdf ? 'rgba(239, 68, 68, 0.28)' : 'rgba(14, 165, 233, 0.28)'}`,
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        flexShrink: 0
                                                      }}>
                                                        {isPdf ? (
                                                          <FileText size={20} color="#ef4444" />
                                                        ) : (
                                                          <ImageIcon size={20} color="#0284c7" />
                                                        )}
                                                      </div>
                                                      <div style={{ flex: 1, minWidth: 0 }}>
                                                        <div style={{
                                                          fontWeight: 700,
                                                          overflow: 'hidden',
                                                          textOverflow: 'ellipsis',
                                                          whiteSpace: 'nowrap',
                                                          fontSize: '0.82rem',
                                                          color: 'var(--text-primary)',
                                                          lineHeight: 1.3
                                                        }}>
                                                          {att.file_name || (isPdf ? 'Dokumen.pdf' : 'Lampiran_Gambar.jpg')}
                                                        </div>
                                                        <div style={{
                                                          fontSize: '0.68rem',
                                                          color: 'var(--text-secondary, var(--text-muted))',
                                                          marginTop: '0.12rem',
                                                          fontWeight: 500,
                                                          whiteSpace: 'nowrap',
                                                          overflow: 'hidden',
                                                          textOverflow: 'ellipsis'
                                                        }}>
                                                          {isPdf ? 'Dokumen PDF' : 'Lampiran Gambar'} {att.file_size ? `• ${(att.file_size / 1024).toFixed(0)} KB` : ''}
                                                        </div>
                                                      </div>
                                                    </div>

                                                    {/* Action Buttons Row */}
                                                    <div style={{
                                                      display: 'grid',
                                                      gridTemplateColumns: '1fr 1fr',
                                                      gap: '0.45rem',
                                                      paddingTop: '0.5rem',
                                                      borderTop: '1px solid var(--border-light)',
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
                                                          gap: '0.35rem',
                                                          minHeight: '44px',
                                                          padding: '0.42rem 0.65rem',
                                                          borderRadius: '0.5rem',
                                                          backgroundColor: '#0369a1',
                                                          color: '#ffffff',
                                                          border: 'none',
                                                          fontSize: '0.74rem',
                                                          fontWeight: 700,
                                                          cursor: 'pointer',
                                                          boxShadow: '0 2px 8px var(--primary-glow, rgba(2, 132, 199, 0.35))'
                                                        }}
                                                        title="Lihat Pratinjau Dokumen / Gambar"
                                                      >
                                                        <Eye size={13} strokeWidth={2.2} /> Preview
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={(e) => handleDownloadAttachment(att, e)}
                                                        style={{
                                                          display: 'inline-flex',
                                                          alignItems: 'center',
                                                          justifyContent: 'center',
                                                          gap: '0.35rem',
                                                          minHeight: '44px',
                                                          padding: '0.42rem 0.65rem',
                                                          borderRadius: '0.5rem',
                                                          backgroundColor: 'var(--bg-deep)',
                                                          color: 'var(--text-primary)',
                                                          border: '1px solid var(--border-light)',
                                                          fontSize: '0.74rem',
                                                          fontWeight: 600,
                                                          cursor: 'pointer'
                                                        }}
                                                        title="Unduh Berkas Lampiran"
                                                      >
                                                        <Download size={13} strokeWidth={2.2} /> Unduh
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
                            })}
                            <div ref={messagesEndRef} />
                          </>
                        );
                      })()}
                    </div>

                    {/* Compact Docked Reply Composer (2-Row Layout: Top Mode/Tools + Input Row) */}
                    <div style={{
                      padding: '0.65rem 1.05rem',
                      borderTop: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-card)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.45rem',
                      flexShrink: 0
                    }}>
                      {ticketDetail.status === 'closed' ? (
                        <div style={{
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.6rem',
                          backgroundColor: 'var(--bg-deep)',
                          color: 'var(--text-muted)',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.4rem',
                          border: '1px solid var(--border-light)'
                        }}>
                          <Lock size={14} />
                          <span>Tiket telah ditutup permanen (Read-Only). Balasan dinonaktifkan.</span>
                        </div>
                      ) : (
                        <>
                          {/* Attachment Previews */}
                          {ticketReplyAttachments.length > 0 && (
                            <div style={{ display: 'flex', gap: '0.4rem', overflowX: 'auto', padding: '0.15rem 0', alignItems: 'center' }}>
                              {ticketReplyAttachments.map((att: any, idx: any) => (
                                <div key={idx} style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.3rem',
                                  padding: '0.18rem 0.22rem 0.18rem 0.3rem',
                                  borderRadius: '0.55rem',
                                  border: '1px solid var(--border-light)',
                                  flexShrink: 0,
                                  backgroundColor: 'var(--bg-deep)'
                                }}>
                                  <div style={{
                                    width: '32px',
                                    height: '32px',
                                    borderRadius: '0.35rem',
                                    overflow: 'hidden',
                                    flexShrink: 0,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                  }}>
                                    {(att.file_type === 'application/pdf' || att.file_name?.toLowerCase().endsWith('.pdf')) ? (
                                      <div
                                        onClick={() => openDocumentPreview(att)}
                                        style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%' }}
                                        title="Klik untuk melihat pratinjau dokumen PDF"
                                      >
                                        <FileText size={18} color={redText} />
                                      </div>
                                    ) : (
                                      <SafeImage
                                        src={att.blob_url || att.file_url}
                                        alt="Attachment"
                                        compact
                                        onClick={() => openDocumentPreview(att)}
                                        style={{ width: '100%', height: '100%', objectFit: 'cover', cursor: 'pointer' }}
                                        title="Klik untuk melihat pratinjau gambar"
                                      />
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    aria-label={`Hapus lampiran ${att.file_name || idx + 1}`}
                                    onClick={() => setTicketReplyAttachments((prev: any) => prev.filter((_: any, i: any) => i !== idx))}
                                    style={{
                                      minWidth: '36px',
                                      minHeight: '36px',
                                      borderRadius: '0.4rem',
                                      backgroundColor: 'transparent',
                                      color: 'var(--text-muted)',
                                      border: 'none',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      cursor: 'pointer',
                                      padding: 0
                                    }}
                                  >
                                    <X size={13} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}

                          {!canReplySupport ? (
                            <div style={{
                              padding: '0.72rem 0.9rem',
                              borderRadius: '0.55rem',
                              backgroundColor: 'var(--bg-deep)',
                              border: '1px solid var(--border-light)',
                              color: 'var(--text-muted)',
                              fontSize: '0.76rem',
                              fontWeight: 600,
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.45rem',
                              justifyContent: 'center',
                              width: '100%'
                            }}>
                              <Lock size={14} />
                              <span>Mode Hanya Baca: Akun Anda tidak memiliki wewenang membalas tiket.</span>
                            </div>
                          ) : (
                            <>
                              {/* Row 1: Single Unified Strip (Mode Segmented Control Left + Attachment & Template Tools Right) */}
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.45rem', flexWrap: 'wrap' }}>
                                <div style={{
                                  display: 'inline-grid',
                                  gridTemplateColumns: '1fr 1fr',
                                  gap: '0.25rem',
                                  backgroundColor: 'var(--bg-deep)',
                                  borderRadius: '0.55rem',
                                  padding: '3px',
                                  border: '1px solid var(--border-light)',
                                  flex: '1 1 220px',
                                  maxWidth: '310px'
                                }}>
                                  <button
                                    type="button"
                                    onClick={() => setIsInternalNote(false)}
                                    style={{
                                      minHeight: '44px',
                                      padding: '0 0.55rem',
                                      borderRadius: '0.42rem',
                                      fontSize: '0.72rem',
                                      fontWeight: !isInternalNote ? 800 : 600,
                                      backgroundColor: !isInternalNote ? '#0369a1' : 'transparent',
                                      color: !isInternalNote ? '#ffffff' : 'var(--text-muted)',
                                      border: 'none',
                                      cursor: 'pointer',
                                      whiteSpace: 'nowrap'
                                    }}
                                  >
                                    Balas Merchant
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setIsInternalNote(true)}
                                    style={{
                                      minHeight: '44px',
                                      padding: '0 0.55rem',
                                      borderRadius: '0.42rem',
                                      fontSize: '0.72rem',
                                      fontWeight: isInternalNote ? 800 : 600,
                                      backgroundColor: isInternalNote ? '#b45309' : 'transparent',
                                      color: isInternalNote ? '#ffffff' : 'var(--text-muted)',
                                      border: 'none',
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      gap: '0.28rem',
                                      whiteSpace: 'nowrap'
                                    }}
                                  >
                                    <Lock size={11} />
                                    <span>Catatan</span>
                                  </button>
                                </div>

                                <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                                  <input
                                    type="file"
                                    ref={fileInputRef}
                                    style={{ display: 'none' }}
                                    onChange={e => handleUploadTicketAttachment(e.target.files)}
                                    multiple
                                    accept="image/*,.pdf"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={isUploadingTicketAttachment}
                                    title="Lampirkan File (Gambar/PDF)"
                                    style={{
                                      minHeight: '44px',
                                      padding: '0 0.68rem',
                                      borderRadius: '0.52rem',
                                      border: '1px solid var(--border-light)',
                                      backgroundColor: 'var(--bg-deep)',
                                      color: 'var(--text-muted)',
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.3rem',
                                      fontSize: '0.72rem',
                                      fontWeight: 700
                                    }}
                                  >
                                    {isUploadingTicketAttachment ? (
                                      <RefreshCw size={14} className="animate-spin" color="var(--primary)" />
                                    ) : (
                                      <Paperclip size={14} />
                                    )}
                                    <span>({ticketReplyAttachments.length}/5)</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      fetchCannedTemplates(1, '', 'all', 100, false, true);
                                      setShowCannedModal(true);
                                    }}
                                    title="Gunakan Template CS"
                                    style={{
                                      minHeight: '44px',
                                      padding: '0 0.72rem',
                                      borderRadius: '0.52rem',
                                      border: '1px solid var(--border-light)',
                                      backgroundColor: 'var(--bg-deep)',
                                      color: ambText,
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.3rem',
                                      fontSize: '0.72rem',
                                      fontWeight: 700
                                    }}
                                  >
                                    <Zap size={13} color={ambText} />
                                    <span>Template</span>
                                  </button>
                                </div>
                              </div>

                              {/* Row 2: Textarea + Send */}
                              <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'flex-end', width: '100%' }}>
                                <textarea
                                  rows={2}
                                  value={ticketReply}
                                  onChange={e => setTicketReply(e.target.value)}
                                  placeholder={isInternalNote ? 'Tulis catatan internal tim CS...' : 'Tulis balasan bantuan ke merchant...'}
                                  style={{
                                    flex: 1,
                                    minHeight: '44px',
                                    padding: '0.55rem 0.8rem',
                                    borderRadius: '0.55rem',
                                    border: `1px solid ${isInternalNote ? 'rgba(245, 158, 11, 0.4)' : 'var(--border-light)'}`,
                                    backgroundColor: isInternalNote ? 'rgba(245, 158, 11, 0.05)' : 'var(--bg-deep)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.8rem',
                                    outline: 'none',
                                    resize: 'none',
                                    lineHeight: 1.4
                                  }}
                                />

                                <button
                                  type="button"
                                  onClick={() => handleSendTicketReply(isInternalNote)}
                                  disabled={isSendingTicketReply || (!ticketReply.trim() && ticketReplyAttachments.length === 0)}
                                  style={{
                                    minHeight: '44px',
                                    padding: '0 1.1rem',
                                    borderRadius: '0.55rem',
                                    border: 'none',
                                    backgroundColor: isInternalNote ? '#b45309' : '#0369a1',
                                    color: '#ffffff',
                                    fontWeight: 700,
                                    fontSize: '0.8rem',
                                    cursor: (isSendingTicketReply || (!ticketReply.trim() && ticketReplyAttachments.length === 0)) ? 'not-allowed' : 'pointer',
                                    opacity: (isSendingTicketReply || (!ticketReply.trim() && ticketReplyAttachments.length === 0)) ? 0.55 : 1,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.35rem',
                                    whiteSpace: 'nowrap'
                                  }}
                                >
                                  <Send size={14} />
                                  <span>{isSendingTicketReply ? 'Mengirim...' : (isInternalNote ? 'Simpan' : 'Kirim')}</span>
                                </button>
                              </div>
                            </>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                )
              }
            />
            </ErrorBoundary>
          )
  );
};

export default TabletPlatformSupportView;
