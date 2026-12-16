import { MerchantPageLoading } from '../../../shared/navigation/MerchantPageBoundary';
import React from 'react';
import { createPortal } from 'react-dom';
import { CatalogFieldError } from '../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../shared/catalog/catalogFieldValidationStyles';
import { HelpDeflectionSuggestions, SharedHelpKnowledgeBase } from '../../../shared/support/SharedHelpKnowledgeBase';
import { generateSupportIdempotencyKey, normalizeSupportTicket, SUPPORT_TICKET_CATEGORIES, SUPPORT_TICKET_PRIORITIES } from '../../../shared/support/supportHelpers';
import { focusFieldByKey, validateSupportTicketFields } from '../../../shared/validation/commonFormValidation';
import { DesktopCustomSelect } from '../components/DesktopCustomSelect';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { OfficialContactModal } from '../components/OfficialContactModal';
import { getChatFirstName } from '../constants/catalogDomainConstants';
import { API_BASE } from '../utils/apiClient';
import { smartBack, useModalBackHandler } from '../utils/navigation';
import { ArrowLeft, BookOpen, Bot, Check, CheckCircle2, Clock, Download, Eye, FileText, Headphones, HelpCircle, Image, Info, Loader, MessageSquare, Paperclip, Plus, RefreshCw, Scale, Search, Send, ShieldAlert, ShieldCheck, Star, Store, Tag, Upload, User, X } from 'lucide-react';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

const getTicketCategoryMeta = (val?: string) => {
      const c = (val || 'general').toLowerCase();
      switch (c) {
        case 'billing':
        case 'payment':
          return {
            label: 'Pembayaran & Paket Pro',
            shortLabel: 'Pembayaran',
            bg: 'rgba(16, 185, 129, 0.12)',
            color: 'var(--status-success-text, #047857)',
            border: '1px solid rgba(16, 185, 129, 0.3)'
          };
        case 'technical':
          return {
            label: 'Kendala Teknis & Fitur',
            shortLabel: 'Teknis & Fitur',
            bg: 'rgba(99, 102, 241, 0.12)',
            color: 'var(--status-accent-text, #6d28d9)',
            border: '1px solid rgba(99, 102, 241, 0.3)'
          };
        case 'catalog_help':
        case 'catalog':
          return {
            label: 'Bantuan Pengelolaan Katalog',
            shortLabel: 'Bantuan Katalog',
            bg: 'rgba(245, 158, 11, 0.12)',
            color: 'var(--status-warning-text, #b45309)',
            border: '1px solid rgba(245, 158, 11, 0.3)'
          };
        case 'compliance':
        case 'suspension':
        case 'appeal':
          return {
            label: 'Banding Kepatuhan & Akun',
            shortLabel: 'Kepatuhan & Banding',
            bg: 'rgba(239, 68, 68, 0.12)',
            color: 'var(--status-danger-text, #b91c1c)',
            border: '1px solid rgba(239, 68, 68, 0.3)'
          };
        case 'account':
          return {
            label: 'Kendala Akun & Profil',
            shortLabel: 'Akun & Profil',
            bg: 'rgba(236, 72, 153, 0.12)',
            color: 'var(--status-danger-text, #b91c1c)',
            border: '1px solid rgba(236, 72, 153, 0.3)'
          };
        case 'general':
        default:
          return {
            label: 'Pertanyaan Umum',
            shortLabel: 'Umum',
            bg: 'rgba(14, 165, 233, 0.12)',
            color: 'var(--status-info-text, #0369a1)',
            border: '1px solid rgba(14, 165, 233, 0.3)'
          };
      }
    };

const getTicketPriorityMeta = (priority?: string) => {
      const p = (priority || 'medium').toLowerCase();
      switch (p) {
        case 'urgent':
          return {
            label: 'Mendesak',
            color: 'var(--status-danger-text, #b91c1c)',
            bg: 'rgba(239, 68, 68, 0.12)',
            border: 'rgba(239, 68, 68, 0.28)'
          };
        case 'high':
          return {
            label: 'Tinggi',
            color: 'var(--status-orange-text, #9a3412)',
            bg: 'rgba(249, 115, 22, 0.12)',
            border: 'rgba(249, 115, 22, 0.28)'
          };
        case 'low':
          return {
            label: 'Rendah',
            color: 'var(--text-secondary)',
            bg: 'rgba(100, 116, 139, 0.1)',
            border: 'rgba(100, 116, 139, 0.22)'
          };
        case 'medium':
        default:
          return {
            label: 'Sedang',
            color: 'var(--status-info-text, #0369a1)',
            bg: 'rgba(2, 132, 199, 0.1)',
            border: 'rgba(2, 132, 199, 0.22)'
          };
      }
    };

const getTicketStatusBadge = (status?: string) => {
      const s = (status || 'open').toLowerCase();
      switch (s) {
        case 'resolved':
        case 'closed':
          return {
            label: 'Selesai',
            isResolved: true,
            color: 'var(--status-success-text, #065f46)',
            bg: 'rgba(16, 185, 129, 0.12)',
            border: 'rgba(16, 185, 129, 0.28)'
          };
        case 'in_progress':
          return {
            label: 'Sedang Diproses',
            isResolved: false,
            color: 'var(--status-warning-text, #92400e)',
            bg: 'rgba(245, 158, 11, 0.12)',
            border: 'rgba(245, 158, 11, 0.28)'
          };
        case 'waiting_agent':
          return {
            label: 'Menunggu CS',
            isResolved: false,
            color: 'var(--status-purple-text, #6d28d9)',
            bg: 'rgba(139, 92, 246, 0.12)',
            border: 'rgba(139, 92, 246, 0.28)'
          };
        case 'waiting_user':
          return {
            label: 'Menunggu Balasan Anda',
            isResolved: false,
            color: 'var(--status-danger-text, #b91c1c)',
            bg: 'rgba(236, 72, 153, 0.12)',
            border: 'rgba(236, 72, 153, 0.28)'
          };
        case 'open':
        default:
          return {
            label: 'Tiket Terbuka',
            isResolved: false,
            color: 'var(--status-info-text, #0369a1)',
            bg: 'rgba(59, 130, 246, 0.12)',
            border: 'rgba(59, 130, 246, 0.28)'
          };
      }
    };

export interface DesktopMerchantHelpViewProps {
  adminUser: any;
  csatComment: any;
  csatHoverRating: any;
  csatRating: any;
  desktopTicketChatContainerRef: any;
  fetchSupportTickets: (...args: any[]) => any;
  fetchTicketDetails: (...args: any[]) => any;
  filteredTickets: any[];
  getAuthHeaders: any;
  getStoreSlug: () => string | null;
  handleDownloadDocument: any;
  handleSubmitCSAT: any;
  handleUploadSupportAttachment: any;
  isSubmittingCSAT: any;
  isSubmittingReply: any;
  isSubmittingTicket: any;
  isUploadingAttachment: any;
  loadingTickets: any;
  markTicketIdRead: (id: string | number) => void;
  merchantTicketTextareaRef: any;
  messagesEndRef: any;
  newTicketForm: any;
  openDocumentPreview: any;
  platformSettings: any;
  readTicketIds: Set<string>;
  resolveActiveStoreSlug: any;
  selectedTicket: { messages: any[]; [key: string]: any } | null;
  setAdminTab: FlexibleSetter;
  setCsatComment: FlexibleSetter;
  setCsatHoverRating: FlexibleSetter;
  setCsatRating: FlexibleSetter;
  setIsSubmittingReply: FlexibleSetter;
  setIsSubmittingTicket: FlexibleSetter;
  setNewTicketForm: FlexibleSetter;
  setSelectedTicket: FlexibleSetter;
  setShowCreateTicketModal: FlexibleSetter;
  setShowOfficialContactModal: FlexibleSetter;
  setTicketFieldErrors: FlexibleSetter;
  setTicketFilter: FlexibleSetter;
  setTicketJumpPage: FlexibleSetter;
  setTicketLimit: FlexibleSetter;
  setTicketNewAttachments: FlexibleSetter;
  setTicketPage: FlexibleSetter;
  setTicketReplyAttachments: FlexibleSetter;
  setTicketReplyText: FlexibleSetter;
  setTicketSearch: FlexibleSetter;
  setTickets: FlexibleSetter;
  settings: any;
  showCreateTicketModal: any;
  showOfficialContactModal: any;
  showToast: (message: string, type?: 'success' | 'error' | 'info', actionLabel?: string, onAction?: () => void) => void;
  storeSlug: any;
  supportAttachmentSrc: any;
  supportCreateIdemRef: any;
  supportReplyIdemRef: any;
  ticketFieldErrors: any;
  ticketFilter: any;
  ticketJumpPage: any;
  ticketLimit: any;
  ticketMetrics: any;
  ticketNewAttachments: any[];
  ticketPage: any;
  ticketReplyAttachments: any[];
  ticketReplyText: any;
  ticketSearch: any;
  ticketTotalItems: any;
  ticketTotalPages: any;
  tickets: any[];
  userStores: any[];
}

export const DesktopMerchantHelpView: React.FC<DesktopMerchantHelpViewProps> = ({
  adminUser,
  csatComment,
  csatHoverRating,
  csatRating,
  desktopTicketChatContainerRef,
  fetchSupportTickets,
  fetchTicketDetails,
  filteredTickets,
  getAuthHeaders,
  getStoreSlug,
  handleDownloadDocument,
  handleSubmitCSAT,
  handleUploadSupportAttachment,
  isSubmittingCSAT,
  isSubmittingReply,
  isSubmittingTicket,
  isUploadingAttachment,
  loadingTickets,
  markTicketIdRead,
  merchantTicketTextareaRef,
  messagesEndRef,
  newTicketForm,
  openDocumentPreview,
  platformSettings,
  readTicketIds,
  resolveActiveStoreSlug,
  selectedTicket,
  setAdminTab,
  setCsatComment,
  setCsatHoverRating,
  setCsatRating,
  setIsSubmittingReply,
  setIsSubmittingTicket,
  setNewTicketForm,
  setSelectedTicket,
  setShowCreateTicketModal,
  setShowOfficialContactModal,
  setTicketFieldErrors,
  setTicketFilter,
  setTicketJumpPage,
  setTicketLimit,
  setTicketNewAttachments,
  setTicketPage,
  setTicketReplyAttachments,
  setTicketReplyText,
  setTicketSearch,
  setTickets,
  settings,
  showCreateTicketModal,
  showOfficialContactModal,
  showToast,
  storeSlug,
  supportAttachmentSrc,
  supportCreateIdemRef,
  supportReplyIdemRef,
  ticketFieldErrors,
  ticketFilter,
  ticketJumpPage,
  ticketLimit,
  ticketMetrics,
  ticketNewAttachments,
  ticketPage,
  ticketReplyAttachments,
  ticketReplyText,
  ticketSearch,
  ticketTotalItems,
  ticketTotalPages,
  tickets,
  userStores
}) => {
  const [showKbPanel, setShowKbPanel] = React.useState(false);
  const [confirmCloseTicketOpen, setConfirmCloseTicketOpen] = React.useState(false);
  const [isClosingTicket, setIsClosingTicket] = React.useState(false);
  const autoSelectedTicketRef = React.useRef<string | number | null>(null);

  useModalBackHandler({
    isOpen: confirmCloseTicketOpen,
    onClose: () => {
      if (!isClosingTicket) setConfirmCloseTicketOpen(false);
    },
    modalId: 'desktop-close-ticket-confirm'
  });

  const handleConfirmCloseTicket = React.useCallback(async () => {
    if (!selectedTicket?.id || isClosingTicket) return;
    setIsClosingTicket(true);
    try {
      const res = await fetch(`${API_BASE}/support/tickets/${selectedTicket.id}/close`, {
        method: 'POST',
        headers: getAuthHeaders()
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast('Tiket bantuan berhasil ditandai selesai dan ditutup.');
        setConfirmCloseTicketOpen(false);
        setSelectedTicket((prev: any) => prev ? { ...prev, status: 'closed' } : null);
        setTickets((prev: any[]) => prev.map((t: any) => t.id === selectedTicket.id ? { ...t, status: 'closed' } : t));
        fetchTicketDetails(selectedTicket.id);
        fetchSupportTickets(true);
      } else {
        showToast(data.message || 'Gagal menutup tiket bantuan.', 'error');
      }
    } catch {
      showToast('Koneksi terputus. Gagal menutup tiket bantuan.', 'error');
    } finally {
      setIsClosingTicket(false);
    }
  }, [selectedTicket?.id, isClosingTicket, getAuthHeaders, showToast, setSelectedTicket, setTickets, fetchTicketDetails, fetchSupportTickets]);

  React.useEffect(() => {
    if (selectedTicket || loadingTickets || !filteredTickets || filteredTickets.length === 0) return;
    const first = filteredTickets[0];
    if (!first || autoSelectedTicketRef.current === first.id) return;
    autoSelectedTicketRef.current = first.id;
    setSelectedTicket(first);
    fetchTicketDetails(first.id);
  }, [selectedTicket, loadingTickets, filteredTickets, setSelectedTicket, fetchTicketDetails]);

  if (loadingTickets && tickets.length === 0 && ticketPage === 1 && ticketFilter === 'all' &&
      !ticketSearch && !(selectedTicket || showCreateTicketModal)) {
    return <MerchantPageLoading />;
  }

  return (
    (
                <ErrorBoundary sectionName="Pusat Bantuan & Tiket">
                {(() => {
                const isSuspendedAccount = settings.dormancy_status === 'suspended' || settings.is_suspended;
                const currentStoreSlug = (storeSlug || getStoreSlug() || '').toLowerCase();
                const currentStoreObj = userStores?.find(s => s.slug?.toLowerCase() === currentStoreSlug);
                const currentStoreId = currentStoreObj?.id;

                const activeAppeal = isSuspendedAccount ? tickets.find(t => {
                  const isCurrentStore = (!t.store_id && !currentStoreId) || 
                    (currentStoreId && t.store_id === currentStoreId) || 
                    (t.store?.slug || '').toLowerCase() === currentStoreSlug;
                  if (!isCurrentStore) return false;
                  const cat = (t.category || '').toLowerCase();
                  const isAppealTicket = cat === 'appeal' ||
                    cat === 'catalog_help' || 
                    cat === 'compliance' ||
                    (t.subject || '').toLowerCase().includes('banding') || 
                    (t.subject || '').toLowerCase().includes('pembekuan') || 
                    (t.subject || '').toLowerCase().includes('suspend');
                  if (!isAppealTicket) return false;
                  if (settings.dormancy_suspended_at) {
                    const suspendedTime = new Date(settings.dormancy_suspended_at).getTime();
                    const ticketTime = new Date(t.created_at).getTime();
                    if (ticketTime < suspendedTime - 2 * 60 * 1000) return false;
                  }
                  return true;
                }) : null;
                const isActiveAppealOpen = Boolean(activeAppeal && activeAppeal.status !== 'resolved' && activeAppeal.status !== 'closed');
                const isActiveAppealRejected = Boolean(activeAppeal && (activeAppeal.status === 'resolved' || activeAppeal.status === 'closed') && activeAppeal.appeal_decision === 'rejected');

                return (
                  <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', width: '100%' }}>
                  
                  {/* Compact Single-Row Command Bar (Consistent with Split-Pane Inbox) */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                    padding: '0.1rem 0.15rem'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                      {isSuspendedAccount && (
                        <button
                          type="button"
                          onClick={() => {
                            const slug = storeSlug || getStoreSlug();
                            smartBack(() => {
                              setAdminTab('items');
                              if (slug) window.history.replaceState({}, '', `/${slug}/admin`);
                            });
                          }}
                          style={{
                            padding: '0.45rem 0.82rem',
                            borderRadius: '0.58rem',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            backgroundColor: 'var(--bg-card)',
                            color: 'var(--text-primary)',
                            border: '1px solid var(--border-light)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap'
                          }}
                          title="Kembali ke Beranda Banding"
                        >
                          <ArrowLeft size={15} />
                          <span>Kembali</span>
                        </button>
                      )}
                      <div style={{ 
                        width: '38px', 
                        height: '38px', 
                        borderRadius: '0.72rem', 
                        backgroundColor: isSuspendedAccount ? 'rgba(239, 68, 68, 0.12)' : 'var(--primary-glow)', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center', 
                        color: isSuspendedAccount ? '#ef4444' : 'var(--primary)', 
                        border: '1px solid var(--border-hover, var(--border-light))',
                        flexShrink: 0
                      }}>
                        {isSuspendedAccount ? <Scale size={18} /> : <HelpCircle size={18} />}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <h1 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.01em' }}>
                          {isSuspendedAccount ? 'Pusat Banding Kepatuhan & Tiket' : 'Pusat Bantuan & Tiket'}
                        </h1>
                        <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', margin: '0.14rem 0 0 0' }}>
                          Total <strong style={{ color: 'var(--text-primary)' }}>{ticketMetrics.total}</strong> tiket
                          {' • '}
                          <strong style={{ color: ticketMetrics.active > 0 ? '#f59e0b' : 'var(--text-primary)' }}>{ticketMetrics.active}</strong> aktif diproses
                        </p>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      {!isSuspendedAccount && (
                        <button
                          type="button"
                          className="catavor-inbox-btn"
                          aria-expanded={showKbPanel}
                          onClick={() => setShowKbPanel(prev => !prev)}
                          style={{
                            padding: '0.46rem 0.85rem',
                            borderRadius: '0.58rem',
                            fontSize: '0.77rem',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            backgroundColor: showKbPanel ? 'var(--primary-glow)' : 'var(--bg-card)',
                            color: showKbPanel ? 'var(--primary)' : 'var(--text-primary)',
                            border: showKbPanel ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          <BookOpen size={14} />
                          <span>{showKbPanel ? 'Tutup Panduan' : 'Panduan Mandiri'}</span>
                        </button>
                      )}

                      {/* Official Contact Button (Desktop) */}
                      <button
                        type="button"
                        className="catavor-inbox-btn"
                        onClick={() => setShowOfficialContactModal(true)}
                        style={{
                          padding: '0.46rem 0.88rem',
                          borderRadius: '0.58rem',
                          fontSize: '0.77rem',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          backgroundColor: 'var(--bg-card)',
                          color: 'var(--text-primary)',
                          border: '1px solid var(--border-light)',
                          cursor: 'pointer',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        <Headphones size={14} color="var(--primary)" />
                        <span>Kontak Resmi</span>
                      </button>

                      {!(isSuspendedAccount && isActiveAppealOpen) ? (
                        <button
                          type="button"
                          className="btn-primary catavor-inbox-btn"
                          onClick={() => {
                            if (isSuspendedAccount) {
                              setNewTicketForm({
                                subject: `Banding Kepatuhan: Peninjauan Pembekuan Profil Katalog (${settings.store_title || storeSlug || 'Katalog'})`,
                                category: 'compliance',
                                priority: 'high',
                                message: `Halo Tim Kepatuhan & Bantuan Platform Catavor,\n\nSaya selaku pengelola profil katalog mengajukan permohonan peninjauan kembali atas penangguhan/pembekuan pada profil katalog kami:\n- Nama Profil Katalog: ${settings.store_title || '-'}\n- Status Terdeteksi: ${settings.dormancy_status || 'suspended'}\n\nKami siap memberikan bukti kepatuhan atau melakukan perbaikan katalog yang diperlukan sesuai panduan komunitas platform.\n\nTerima kasih atas perhatian dan dukungannya.`
                              });
                            }
                            setShowCreateTicketModal(true);
                          }}
                          style={{
                            padding: '0.48rem 0.98rem',
                            borderRadius: '0.58rem',
                            fontSize: '0.78rem',
                            fontWeight: 800,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            whiteSpace: 'nowrap',
                            boxShadow: '0 4px 14px var(--primary-glow)'
                          }}
                        >
                          {isSuspendedAccount ? <Scale size={15} /> : <Plus size={15} />}
                          <span>{isSuspendedAccount ? 'Ajukan Banding Baru' : 'Buat Tiket Baru'}</span>
                        </button>
                      ) : (
                        <div style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                          padding: '0.45rem 0.85rem',
                          borderRadius: '0.58rem',
                          backgroundColor: isActiveAppealRejected ? 'rgba(225, 29, 72, 0.12)' : 'rgba(245, 158, 11, 0.12)',
                          border: `1px solid ${isActiveAppealRejected ? 'rgba(225, 29, 72, 0.35)' : 'rgba(245, 158, 11, 0.35)'}`,
                          color: isActiveAppealRejected ? '#e11d48' : '#f59e0b',
                          fontSize: '0.77rem',
                          fontWeight: 700,
                          whiteSpace: 'nowrap'
                        }}>
                          <Clock size={14} />
                          <span>Banding Ditinjau (#{activeAppeal?.ticket_number || activeAppeal?.id})</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {!isSuspendedAccount && showKbPanel && (
                    <SharedHelpKnowledgeBase
                      formFactor="desktop"
                      onOpenCreateTicket={(prefill) => {
                        if (prefill) {
                          setNewTicketForm((prev) => ({
                            ...prev,
                            subject: prev.subject || `Tanya seputar: ${prefill}`,
                          }));
                        }
                        supportCreateIdemRef.current = generateSupportIdempotencyKey('tk');
                        setShowCreateTicketModal(true);
                      }}
                    />
                  )}

                  {/* MASTER-DETAIL TICKET LAYOUT (Balanced Desktop Split-Pane) */}
                  <div className="desktop-help-split">
                    
                    {/* LEFT PANEL: TICKET LIST & FILTERS */}
                    <div className="glass-panel" style={{ minWidth: 0, padding: '1rem', borderRadius: '1.1rem', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.85rem', height: '100%', minHeight: 0, boxSizing: 'border-box', overflow: 'hidden' }}>
                      
                      {/* Search & Filter Bar */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', flexShrink: 0 }}>
                        <div style={{ position: 'relative' }}>
                          <input
                            type="text"
                            aria-label="Cari ID atau judul tiket bantuan"
                            className="form-input"
                            placeholder="Cari ID atau judul tiket..."
                            value={ticketSearch}
                            onChange={(e) => setTicketSearch(e.target.value)}
                            style={{ paddingLeft: '2.25rem', paddingRight: ticketSearch ? '2rem' : '0.75rem', height: '38px', fontSize: '0.8rem', borderRadius: '0.6rem', width: '100%', boxSizing: 'border-box' }}
                          />
                          <Search size={15} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                          {ticketSearch && (
                            <button
                              type="button"
                              aria-label="Hapus pencarian tiket"
                              onClick={() => setTicketSearch('')}
                              style={{ position: 'absolute', right: '0.65rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '2px' }}
                            >
                              <X size={13} />
                            </button>
                          )}
                        </div>


                        {/* Filter Tabs */}
                        <div style={{ display: 'flex', gap: '0.25rem', background: 'var(--bg-deep)', padding: '0.25rem', borderRadius: '0.6rem', border: '1px solid var(--border-light)' }}>
                          {(() => {
                            const allCount = ticketMetrics.total > 0 ? ticketMetrics.total : tickets.length;
                            const actCount = ticketMetrics.total > 0 ? ticketMetrics.active : tickets.filter(t => t.status === 'open' || t.status === 'in_progress' || t.status === 'waiting_agent' || t.status === 'waiting_user').length;
                            const resCount = ticketMetrics.total > 0 ? ticketMetrics.resolved : tickets.filter(t => t.status === 'resolved' || t.status === 'closed').length;
                            return (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setTicketFilter('all')}
                                  style={{
                                    flex: 1,
                                    padding: '0.35rem',
                                    borderRadius: '0.45rem',
                                    border: 'none',
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    backgroundColor: ticketFilter === 'all' ? 'var(--primary)' : 'transparent',
                                    color: ticketFilter === 'all' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease'
                                  }}
                                >
                                  Semua ({allCount})
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setTicketFilter('active')}
                                  style={{
                                    flex: 1,
                                    padding: '0.35rem',
                                    borderRadius: '0.45rem',
                                    border: 'none',
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    backgroundColor: ticketFilter === 'active' ? 'var(--primary)' : 'transparent',
                                    color: ticketFilter === 'active' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease'
                                  }}
                                >
                                  Aktif ({actCount})
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setTicketFilter('resolved')}
                                  style={{
                                    flex: 1,
                                    padding: '0.35rem',
                                    borderRadius: '0.45rem',
                                    border: 'none',
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    backgroundColor: ticketFilter === 'resolved' ? 'var(--primary)' : 'transparent',
                                    color: ticketFilter === 'resolved' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease'
                                  }}
                                >
                                  Selesai ({resCount})
                                </button>
                              </>
                            );
                          })()}
                        </div>
                      </div>

                      {/* Tickets List */}
                      <div className="catavor-inbox-scroll" style={{ 
                        display: 'flex', 
                        flexDirection: 'column', 
                        gap: '0.65rem', 
                        overflowY: 'auto', 
                        flex: 1, 
                        minHeight: 0, 
                        padding: '0.2rem 0.35rem 0.85rem 0.2rem',
                        boxSizing: 'border-box'
                      }}>
                        {filteredTickets.length === 0 ? (
                          <div style={{ padding: '3rem 1rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                            <MessageSquare size={32} style={{ marginBottom: '0.5rem', opacity: 0.4 }} />
                            <p style={{ fontSize: '0.8rem', margin: 0 }}>Tidak ada tiket yang ditemukan.</p>
                          </div>
                        ) : (
                          filteredTickets.map((ticket) => {
                            const isSelected = selectedTicket?.id === ticket.id;
                            const isResolved = ticket.status === 'resolved' || ticket.status === 'closed';
                            const isInProgress = ticket.status === 'in_progress' || ticket.status === 'waiting_agent';
                            const msgs = Array.isArray(ticket.messages) ? ticket.messages : [];
                            const lastMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;
                            const isUnread = Boolean(!readTicketIds.has(String(ticket.id)) && (ticket.has_unread || (ticket.unread_count && ticket.unread_count > 0)));

                            return (
                              <div
                                key={ticket.id}
                                onClick={() => {
                                  markTicketIdRead(ticket.id);
                                  setTickets((prev: any[]) => prev.map((t: any) => (t.id === ticket.id || String(t.id) === String(ticket.id)) ? { ...t, unread_count: 0, has_unread: false, status: t.status === 'waiting_user' ? 'in_progress' : t.status } : t));
                                  setSelectedTicket(ticket);
                                  try {
                                    sessionStorage.setItem('catavor_merchant_active_ticket_id', String(ticket.id));
                                    sessionStorage.setItem('catavor_merchant_active_ticket_data', JSON.stringify(ticket));
                                  } catch {}
                                  fetchTicketDetails(ticket.id);
                                  const slug = storeSlug || getStoreSlug();
                                  if (slug) {
                                    window.history.pushState({}, '', `/${slug}/admin/help?ticket=${ticket.id}`);
                                  }
                                }}
                                style={{
                                  padding: '0.85rem 0.95rem',
                                  borderRadius: '0.75rem',
                                  border: isSelected 
                                    ? '1.5px solid var(--primary)' 
                                    : (isUnread ? '1.5px solid #0284c7' : '1px solid var(--border-light)'),
                                  backgroundColor: isSelected 
                                    ? 'var(--primary-glow)' 
                                    : (isUnread ? 'rgba(2, 132, 199, 0.08)' : 'var(--bg-deep)'),
                                  cursor: 'pointer',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.45rem',
                                  transition: 'all 0.15s ease',
                                  boxShadow: isSelected ? '0 2px 10px rgba(0,0,0,0.06)' : 'none',
                                  position: 'relative',
                                  overflow: 'hidden',
                                  flexShrink: 0,
                                  boxSizing: 'border-box'
                                }}
                              >
                                {isSelected && (
                                  <div style={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    width: '3.5px',
                                    height: '100%',
                                    backgroundColor: 'var(--primary)'
                                  }} />
                                )}
                                {isUnread && !isSelected && (
                                  <div style={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    width: '3.5px',
                                    height: '100%',
                                    backgroundColor: '#0284c7'
                                  }} />
                                )}

                                {/* Top Row: ID, Store & Status Badges */}
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'nowrap' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', overflow: 'hidden', minWidth: 0 }}>
                                    <span style={{ 
                                       fontSize: '0.72rem', 
                                       fontWeight: 800, 
                                       color: isSelected ? 'var(--primary)' : 'var(--text-secondary)', 
                                       fontFamily: 'monospace',
                                       backgroundColor: 'var(--bg-card)',
                                       padding: '0.12rem 0.4rem',
                                       borderRadius: '0.35rem',
                                       border: '1px solid var(--border-light)',
                                       flexShrink: 0
                                     }}>
                                      {ticket.ticket_number || (ticket as any).ticket_code || (ticket.id ? `TCK-#${ticket.id}` : 'TIKET')}
                                    </span>

                                    {ticket.store && (
                                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', backgroundColor: 'rgba(14, 165, 233, 0.08)', padding: '0.1rem 0.35rem', borderRadius: '0.35rem', border: '1px solid rgba(14, 165, 233, 0.2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '140px' }}>
                                        <Store size={9} color="#0284c7" style={{ flexShrink: 0 }} />
                                        <span style={{ fontSize: '0.64rem', fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                          {(ticket.store as any).store_title || ticket.store.name || ticket.store_slug || 'Toko'}
                                        </span>
                                      </div>
                                    )}
                                  </div>

                                  {(() => {
                                    const isRejectedAppealCard = isResolved && ticket.appeal_decision === 'rejected';
                                    return (
                                      <span style={{
                                        fontSize: '0.64rem',
                                        fontWeight: 800,
                                        padding: '0.14rem 0.5rem',
                                        borderRadius: '999px',
                                        whiteSpace: 'nowrap',
                                        flexShrink: 0,
                                        backgroundColor: isRejectedAppealCard ? 'rgba(225, 29, 72, 0.12)' : (isResolved ? 'rgba(16, 185, 129, 0.12)' : (isUnread ? 'rgba(2, 132, 199, 0.14)' : isInProgress ? 'rgba(245, 158, 11, 0.12)' : 'var(--bg-card)')),
                                        color: isRejectedAppealCard ? '#be123c' : (isResolved ? 'var(--status-success-text, #047857)' : (isUnread ? 'var(--status-info-text, #0369a1)' : isInProgress ? 'var(--status-warning-text, #b45309)' : 'var(--status-info-text, #0369a1)')),
                                        border: `1px solid ${isRejectedAppealCard ? 'rgba(225, 29, 72, 0.32)' : (isResolved ? 'rgba(16, 185, 129, 0.28)' : (isUnread ? 'rgba(2, 132, 199, 0.35)' : isInProgress ? 'rgba(245, 158, 11, 0.28)' : 'rgba(59, 130, 246, 0.28)'))}`,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.28rem'
                                      }}>
                                        {isRejectedAppealCard ? null : isResolved ? <Check size={10} /> : <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: 'currentColor' }} />}
                                        <span>{isRejectedAppealCard ? 'Ditolak' : (isResolved ? 'Selesai' : (isUnread ? 'Balasan CS' : isInProgress ? 'Proses' : 'Open'))}</span>
                                      </span>
                                    );
                                  })()}
                                </div>

                                {/* Subject Line - Clamped to 2 lines to prevent cut off */}
                                <h4 style={{ 
                                  fontSize: '0.86rem', 
                                  fontWeight: isUnread ? 800 : 700, 
                                  color: 'var(--text-primary)', 
                                  margin: 0, 
                                  lineHeight: 1.38, 
                                  display: '-webkit-box',
                                  WebkitLineClamp: 2,
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  wordBreak: 'break-word',
                                  minHeight: '1.2rem'
                                }}>
                                  {(ticket.subject && ticket.subject.trim()) ? ticket.subject : '(Tanpa Judul Kendala)'}
                                </h4>

                                {/* Last message snippet if present */}
                                {lastMsg ? (
                                  <p style={{ 
                                    fontSize: '0.72rem', 
                                    color: 'var(--text-secondary)', 
                                    margin: 0, 
                                    whiteSpace: 'nowrap', 
                                    overflow: 'hidden', 
                                    textOverflow: 'ellipsis',
                                    lineHeight: 1.3
                                  }}>
                                    <strong style={{ color: lastMsg.sender === 'user' ? 'var(--primary-strong, var(--primary))' : lastMsg.sender === 'system' ? '#0284c7' : 'var(--primary-strong, #1d4ed8)' }}>
                                      {lastMsg.sender === 'user'
                                        ? getChatFirstName(lastMsg.sender_name || adminUser?.name || 'Pengelola')
                                        : lastMsg.sender === 'system'
                                          ? 'Sistem Otomatis Catavor'
                                          : (lastMsg.sender_name || (lastMsg.sender === 'agent' || lastMsg.sender === 'support' ? 'Catavor Official Support' : 'User'))}:
                                    </strong> {lastMsg.message || 'Melampirkan berkas'}
                                  </p>
                                ) : (
                                  <p style={{ 
                                    fontSize: '0.72rem', 
                                    color: 'var(--text-muted)', 
                                    margin: 0, 
                                    fontStyle: 'italic',
                                    lineHeight: 1.3,
                                    whiteSpace: 'nowrap', 
                                    overflow: 'hidden', 
                                    textOverflow: 'ellipsis'
                                  }}>
                                    Belum ada pesan obrolan
                                  </p>
                                )}

                                {/* Card Footer: Category tag & updated time */}
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '0.35rem', borderTop: '1px dashed var(--border-light)', fontSize: '0.67rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
                                  {(() => {
                                    const catMeta = getTicketCategoryMeta(ticket.category);
                                    return (
                                      <span style={{
                                        fontWeight: 700,
                                        padding: '0.12rem 0.45rem',
                                        borderRadius: '4px',
                                        backgroundColor: catMeta.bg,
                                        color: catMeta.color,
                                        border: catMeta.border,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.25rem',
                                        fontSize: '0.65rem',
                                        lineHeight: 1.2
                                      }}>
                                        <Tag size={9} style={{ color: catMeta.color }} />
                                        <span>{catMeta.shortLabel || catMeta.label}</span>
                                      </span>
                                    );
                                  })()}
                                  <span style={{ fontWeight: isUnread ? 700 : 500, color: isUnread ? 'var(--primary-strong, #1d4ed8)' : 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                    {ticket.updated_at || ticket.created_at}
                                  </span>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>

                      {/* Enterprise Data Table Pagination Controls */}
                      {ticketTotalItems > 0 && (
                        <div style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.55rem',
                          padding: '0.75rem 0.25rem 0.25rem',
                          marginTop: 'auto',
                          flexShrink: 0,
                          borderTop: '1px solid var(--border-light)',
                          fontSize: '0.74rem'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>
                              {Math.min((ticketPage - 1) * ticketLimit + 1, ticketTotalItems)}–{Math.min(ticketPage * ticketLimit, ticketTotalItems)} dari {ticketTotalItems}
                            </span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                              <DesktopCustomSelect
                                value={String(ticketLimit)}
                                onChange={(val) => {
                                  const next = parseInt(val, 10) || 15;
                                  setTicketLimit(next);
                                  setTicketPage(1);
                                }}
                                options={[10, 15, 25, 50].map(sz => ({ value: String(sz), label: `${sz}/hal` }))}
                                triggerStyle={{ minHeight: '28px', padding: '0.2rem 0.5rem', fontSize: '0.72rem' }}
                                ariaLabel="Jumlah tiket per halaman"
                              />
                            </div>
                          </div>

                          {ticketTotalPages > 1 && (
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.3rem', flexWrap: 'wrap' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                <button
                                  type="button"
                                  disabled={ticketPage <= 1 || loadingTickets}
                                  onClick={() => setTicketPage(p => Math.max(1, p - 1))}
                                  style={{
                                    padding: '0.28rem 0.55rem',
                                    borderRadius: '0.45rem',
                                    border: '1px solid var(--border-light)',
                                    backgroundColor: ticketPage <= 1 ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.08)',
                                    color: ticketPage <= 1 ? 'var(--text-muted)' : 'var(--text-primary)',
                                    cursor: ticketPage <= 1 ? 'not-allowed' : 'pointer',
                                    fontWeight: 600,
                                    fontSize: '0.72rem'
                                  }}
                                >
                                  Prev
                                </button>
                                <span style={{ color: 'var(--text-secondary)', fontWeight: 700, padding: '0 0.2rem' }}>
                                  {ticketPage}/{ticketTotalPages}
                                </span>
                                <button
                                  type="button"
                                  disabled={ticketPage >= ticketTotalPages || loadingTickets}
                                  onClick={() => setTicketPage(p => Math.min(ticketTotalPages, p + 1))}
                                  style={{
                                    padding: '0.28rem 0.55rem',
                                    borderRadius: '0.45rem',
                                    border: '1px solid var(--border-light)',
                                    backgroundColor: ticketPage >= ticketTotalPages ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.08)',
                                    color: ticketPage >= ticketTotalPages ? 'var(--text-muted)' : 'var(--text-primary)',
                                    cursor: ticketPage >= ticketTotalPages ? 'not-allowed' : 'pointer',
                                    fontWeight: 600,
                                    fontSize: '0.72rem'
                                  }}
                                >
                                  Next
                                </button>
                              </div>

                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  const p = parseInt(ticketJumpPage, 10);
                                  if (!isNaN(p) && p >= 1 && p <= ticketTotalPages) {
                                    setTicketPage(p);
                                    setTicketJumpPage('');
                                  }
                                }}
                                style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                              >
                                <input
                                  type="number"
                                  min={1}
                                  max={ticketTotalPages}
                                  placeholder="Hal"
                                  value={ticketJumpPage}
                                  onChange={(e) => setTicketJumpPage(e.target.value)}
                                  style={{
                                    width: '44px',
                                    height: '26px',
                                    padding: '0 0.25rem',
                                    borderRadius: '0.4rem',
                                    border: '1px solid var(--border-light)',
                                    backgroundColor: 'var(--bg-deep)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.72rem',
                                    textAlign: 'center'
                                  }}
                                />
                                <button
                                  type="submit"
                                  disabled={!ticketJumpPage}
                                  style={{
                                    height: '26px',
                                    padding: '0 0.45rem',
                                    borderRadius: '0.4rem',
                                    border: '1px solid var(--border-light)',
                                    backgroundColor: 'rgba(255,255,255,0.08)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.7rem',
                                    fontWeight: 700,
                                    cursor: ticketJumpPage ? 'pointer' : 'not-allowed',
                                    opacity: ticketJumpPage ? 1 : 0.45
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

                    {/* RIGHT PANEL: TICKET DETAIL & THREAD */}
                    <div className="glass-panel" style={{ padding: '1.25rem', borderRadius: '1.1rem', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, boxSizing: 'border-box', overflow: 'hidden' }}>
                      {selectedTicket ? (
                        <div key={`desktop-ticket-detail-${selectedTicket.id}`} style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, gap: '0.75rem', boxSizing: 'border-box' }}>
                          
                          {/* Ticket Details Header */}
                          <div style={{ paddingBottom: '0.85rem', borderBottom: '1px solid var(--border-light)', flexShrink: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.6rem', gap: '0.75rem', flexWrap: 'wrap' }}>
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', backgroundColor: 'var(--primary-glow)', padding: '0.2rem 0.65rem', borderRadius: '0.45rem', border: '1px solid var(--border-light)', maxWidth: '100%' }}>
                                <span style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--primary)', fontFamily: 'monospace', letterSpacing: '0.02em', wordBreak: 'break-all' }}>
                                  {selectedTicket.ticket_number || (selectedTicket as any).ticket_code || (selectedTicket.id ? `TCK-#${selectedTicket.id}` : 'TIKET')}
                                </span>
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  onClick={() => setShowOfficialContactModal(true)}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem',
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    padding: '0.28rem 0.65rem',
                                    borderRadius: '0.5rem',
                                    backgroundColor: 'var(--bg-deep)',
                                    color: 'var(--text-secondary)',
                                    border: '1px solid var(--border-light)',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease'
                                  }}
                                  title="Hubungi Kontak Resmi Bantuan Platform"
                                >
                                  <Headphones size={13} color="var(--primary)" />
                                  <span>Kontak Resmi</span>
                                </button>

                                {(() => {
                                  const sMeta = getTicketStatusBadge(selectedTicket.status);
                                  return (
                                    <span style={{
                                      fontSize: '0.74rem',
                                      fontWeight: 800,
                                      padding: '0.25rem 0.75rem',
                                      borderRadius: '999px',
                                      backgroundColor: sMeta.bg,
                                      color: sMeta.color,
                                      border: `1px solid ${sMeta.border}`,
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.3rem'
                                    }}>
                                      {sMeta.isResolved ? <Check size={12} /> : <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'currentColor' }} />}
                                      <span>{sMeta.label}</span>
                                    </span>
                                  );
                                })()}

                                {selectedTicket.status !== 'closed' && selectedTicket.status !== 'resolved' && (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmCloseTicketOpen(true)}
                                    title="Tandai kendala sudah selesai dan tutup tiket"
                                    style={{
                                      background: 'rgba(16, 185, 129, 0.1)',
                                      border: '1px solid rgba(16, 185, 129, 0.35)',
                                      cursor: 'pointer',
                                      color: 'var(--status-success-text, #047857)',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.35rem',
                                      padding: '0.28rem 0.65rem',
                                      borderRadius: '0.5rem',
                                      fontSize: '0.74rem',
                                      fontWeight: 700,
                                      transition: 'all 0.15s ease'
                                    }}
                                  >
                                    <CheckCircle2 size={13} />
                                    <span>Tandai Selesai</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => fetchTicketDetails(selectedTicket.id)}
                                  title="Segarkan Percakapan Tiket"
                                  style={{
                                    background: 'var(--bg-deep)',
                                    border: '1px solid var(--border-light)',
                                    cursor: 'pointer',
                                    color: 'var(--text-secondary)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem',
                                    padding: '0.28rem 0.65rem',
                                    borderRadius: '0.5rem',
                                    fontSize: '0.74rem',
                                    fontWeight: 600,
                                    transition: 'all 0.15s ease'
                                  }}
                                  onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--text-primary)'; e.currentTarget.style.borderColor = 'var(--primary)'; }}
                                  onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-secondary)'; e.currentTarget.style.borderColor = 'var(--border-light)'; }}
                                >
                                  <RefreshCw size={13} />
                                  <span>Segarkan</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedTicket(null);
                                    try {
                                      sessionStorage.removeItem('catavor_merchant_active_ticket_id');
                                      sessionStorage.removeItem('catavor_merchant_active_ticket_data');
                                    } catch {}
                                    const slug = storeSlug || getStoreSlug();
                                    if (slug) window.history.pushState({}, '', `/${slug}/admin/help`);
                                  }}
                                  title="Tutup detail tiket"
                                  aria-label="Tutup detail tiket"
                                  style={{
                                    background: 'var(--bg-deep)',
                                    border: '1px solid var(--border-light)',
                                    cursor: 'pointer',
                                    color: 'var(--text-muted)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: '26px',
                                    height: '26px',
                                    borderRadius: '0.4rem',
                                    transition: 'all 0.15s ease'
                                  }}
                                  onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--text-primary)'; e.currentTarget.style.borderColor = 'var(--primary)'; }}
                                  onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-muted)'; e.currentTarget.style.borderColor = 'var(--border-light)'; }}
                                >
                                  <X size={15} />
                                </button>
                              </div>
                            </div>

                            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.45rem 0', lineHeight: 1.35, wordBreak: 'break-word' }}>
                              {selectedTicket.subject}
                            </h3>

                            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                              <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                                Dibuat: {selectedTicket.created_at}
                              </span>
                              {selectedTicket.store && (
                                <>
                                  <span style={{ fontSize: '0.72rem', color: 'var(--border-light)' }}>&bull;</span>
                                  <span style={{ 
                                    fontSize: '0.72rem', 
                                    fontWeight: 700, 
                                    padding: '0.2rem 0.55rem', 
                                    borderRadius: '6px', 
                                    backgroundColor: 'rgba(14, 165, 233, 0.1)', 
                                    color: 'var(--status-info-text, #0369a1)', 
                                    border: '1px solid rgba(14, 165, 233, 0.25)', 
                                    display: 'inline-flex', 
                                    alignItems: 'center', 
                                    gap: '0.35rem' 
                                  }}>
                                    <Store size={12} color="currentColor" />
                                    <span>{selectedTicket.store.name}</span>
                                    <span style={{ 
                                      fontSize: '0.58rem', 
                                      padding: '0.08rem 0.42rem', 
                                      borderRadius: '4px', 
                                      background: ['enterprise', 'pro_business'].includes(selectedTicket.store.plan || '')
                                        ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' 
                                        : ['pro', 'pro_starter'].includes(selectedTicket.store.plan || '')
                                          ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)' 
                                          : 'rgba(148, 163, 184, 0.2)', 
                                      color: ['enterprise', 'pro_business', 'pro', 'pro_starter'].includes(selectedTicket.store.plan || '') ? '#ffffff' : 'var(--text-secondary)',
                                      fontWeight: 800,
                                      letterSpacing: '0.04em',
                                      boxShadow: ['enterprise', 'pro_business'].includes(selectedTicket.store.plan || '')
                                        ? '0 1px 3px rgba(217, 119, 6, 0.35)' 
                                        : ['pro', 'pro_starter'].includes(selectedTicket.store.plan || '')
                                          ? '0 1px 3px rgba(2, 132, 199, 0.3)' 
                                          : 'none'
                                    }}>
                                       {String(selectedTicket.store.plan || 'FREE').toUpperCase()}
                                    </span>
                                  </span>
                                </>
                              )}
                              {adminUser && (
                                <>
                                  <span style={{ fontSize: '0.72rem', color: 'var(--border-light)' }}>&bull;</span>
                                  <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                                    <User size={11} style={{ color: 'var(--text-muted)' }} />
                                    {adminUser.name || 'Pengelola'}
                                    {adminUser.email && <span style={{ opacity: 0.75, fontSize: '0.66rem' }}>({adminUser.email})</span>}
                                  </span>
                                </>
                              )}
                              <span style={{ fontSize: '0.72rem', color: 'var(--border-light)' }}>&bull;</span>
                              {(() => {
                                const catMeta = getTicketCategoryMeta(selectedTicket.category);
                                return (
                                  <span style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    padding: '0.2rem 0.6rem',
                                    borderRadius: '4px',
                                    backgroundColor: catMeta.bg,
                                    color: catMeta.color,
                                    border: catMeta.border,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.25rem'
                                  }}>
                                    <Tag size={10} style={{ color: catMeta.color }} />
                                    <span>{catMeta.label}</span>
                                  </span>
                                );
                              })()}
                              {(() => {
                                const pMeta = getTicketPriorityMeta(selectedTicket.priority);
                                return (
                                  <span style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    padding: '0.2rem 0.6rem',
                                    borderRadius: '4px',
                                    backgroundColor: pMeta.bg,
                                    color: pMeta.color,
                                    border: `1px solid ${pMeta.border}`,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.3rem'
                                  }}>
                                    <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: pMeta.color }}></span>
                                    <span>Urgensi: {pMeta.label}</span>
                                  </span>
                                );
                              })()}
                            </div>
                          </div>

                          {/* Discussion Thread Messages */}
                          <div ref={desktopTicketChatContainerRef} style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.65rem', paddingRight: '0.5rem', flex: 1, minHeight: 0 }}>
                            {selectedTicket.messages.map((msg) => {
                              const isUser = msg.sender === 'user';
                              const isSystemBot = msg.sender === 'system';

                              if (isSystemBot) {
                                return (
                                  <div
                                    key={msg.id}
                                    style={{
                                      display: 'flex',
                                      flexDirection: 'column',
                                      alignItems: 'center',
                                      width: '100%',
                                      boxSizing: 'border-box',
                                      margin: '0.35rem 0'
                                    }}
                                  >
                                    <div style={{
                                      maxWidth: '92%',
                                      width: '100%',
                                      boxSizing: 'border-box',
                                      overflowWrap: 'anywhere',
                                      wordBreak: 'break-word',
                                      padding: '0.95rem 1.15rem',
                                      borderRadius: '1rem',
                                      background: 'rgba(56, 189, 248, 0.08)',
                                      border: '1px solid rgba(56, 189, 248, 0.3)',
                                      color: 'var(--text-primary)',
                                      boxShadow: '0 4px 16px rgba(0,0,0,0.1)'
                                    }}>
                                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1.5rem', marginBottom: '0.45rem' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                          <Bot size={16} color="#38bdf8" />
                                          <strong style={{ fontSize: '0.82rem', color: '#38bdf8', fontWeight: 800 }}>
                                            Sistem Otomatis Catavor
                                          </strong>
                                        </div>
                                        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{msg.timestamp}</span>
                                      </div>
                                      <p style={{ fontSize: '0.88rem', color: 'var(--text-primary)', margin: 0, lineHeight: 1.55, whiteSpace: 'pre-wrap', wordBreak: 'break-word', overflowWrap: 'anywhere', wordWrap: 'break-word' }}>
                                        {msg.message}
                                      </p>
                                    </div>
                                  </div>
                                );
                              }

                              return (
                                <div
                                  key={msg.id}
                                  style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: isUser ? 'flex-end' : 'flex-start'
                                  }}
                                >
                                  <div style={{
                                    maxWidth: '85%',
                                    minWidth: (msg.attachments && msg.attachments.length > 0) ? '260px' : undefined,
                                    boxSizing: 'border-box',
                                    overflowWrap: 'anywhere',
                                    wordBreak: 'break-word',
                                    padding: '0.95rem 1.15rem',
                                    borderRadius: '0.9rem',
                                    backgroundColor: isUser ? 'var(--bg-deep)' : 'var(--bg-card)',
                                    color: 'var(--text-primary)',
                                    border: isUser ? '1px solid var(--border-light)' : '1px solid rgba(14, 165, 233, 0.25)',
                                    borderLeft: isUser ? '3.5px solid var(--primary)' : '3.5px solid #0284c7',
                                    boxShadow: '0 2px 10px rgba(0,0,0,0.04)'
                                  }}>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1.25rem', marginBottom: '0.45rem', paddingBottom: '0.35rem', borderBottom: '1px solid var(--border-light)' }}>
                                      <strong style={{ fontSize: '0.8rem', color: isUser ? 'var(--text-primary)' : 'var(--primary-strong, #1d4ed8)', display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 800 }}>
                                        {isUser ? (
                                          <User size={14} color="var(--primary)" />
                                        ) : (
                                          <ShieldCheck size={16} color="#0284c7" />
                                        )}
                                        {isUser
                                          ? (selectedTicket.store?.name ? `${selectedTicket.store.name} (${getChatFirstName(msg.sender_name || adminUser?.name || 'Pengelola')})` : getChatFirstName(msg.sender_name || adminUser?.name || 'Pengelola'))
                                          : (msg.sender_name || 'Catavor Official Support')}
                                      </strong>
                                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{msg.timestamp}</span>
                                    </div>
                                    {msg.message ? (
                                      <p style={{ fontSize: '0.86rem', color: 'var(--text-primary)', margin: 0, lineHeight: 1.55, whiteSpace: 'pre-wrap', wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
                                        {msg.message}
                                      </p>
                                    ) : null}

                                    {/* ATTACHMENT IMAGES / SCREENSHOTS GALLERY */}
                                    {msg.attachments && msg.attachments.length > 0 && (
                                      <div style={{
                                        marginTop: msg.message ? '0.75rem' : '0.25rem',
                                        paddingTop: msg.message ? '0.65rem' : '0',
                                        borderTop: msg.message ? '1px dashed var(--border-light)' : 'none'
                                      }}>
                                        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                          <Paperclip size={13} color="var(--primary)" /> {msg.attachments.length} Lampiran Berkas:
                                        </div>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                                          {msg.attachments.map((att: any, idx: number) => {
                                            const isPDF = (att.file_type || '').includes('pdf') || 
                                              (att.file_name || '').toLowerCase().endsWith('.pdf') || 
                                              (att.file_url || '').toLowerCase().endsWith('.pdf');
                                            const isImage = (att.file_type && att.file_type.startsWith('image/')) || 
                                              /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_name || '') || 
                                              /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_url || '');

                                            return (
                                              <div
                                                key={idx}
                                                role="button"
                                                tabIndex={0}
                                                style={{
                                                  display: 'flex',
                                                  flexDirection: 'column',
                                                  gap: '0.55rem',
                                                  padding: '0.75rem 0.85rem',
                                                  borderRadius: '0.85rem',
                                                  backgroundColor: 'var(--bg-card)',
                                                  border: '1px solid var(--border-light)',
                                                  boxShadow: '0 2px 10px rgba(0, 0, 0, 0.04)',
                                                  color: 'var(--text-primary)',
                                                  minWidth: '240px',
                                                  maxWidth: '380px',
                                                  width: '100%',
                                                  boxSizing: 'border-box',
                                                  transition: 'all 0.15s ease'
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
                                                  title="Klik untuk pratinjau berkas di aplikasi"
                                                >
                                                  <div style={{
                                                    width: '38px',
                                                    height: '38px',
                                                    borderRadius: '0.5rem',
                                                    backgroundColor: isPDF ? 'rgba(239, 68, 68, 0.12)' : 'rgba(14, 165, 233, 0.12)',
                                                    border: `1px solid ${isPDF ? 'rgba(239, 68, 68, 0.28)' : 'rgba(14, 165, 233, 0.28)'}`,
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    flexShrink: 0
                                                  }}>
                                                    {isPDF ? (
                                                      <FileText size={20} color="#ef4444" />
                                                    ) : (
                                                      <Image size={20} color="#0284c7" />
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
                                                      {att.file_name || (isPDF ? 'Dokumen.pdf' : isImage ? 'Lampiran_Gambar.jpg' : 'Berkas_Lampiran')}
                                                    </div>
                                                    <div style={{
                                                      fontSize: '0.68rem',
                                                      color: 'var(--text-secondary)',
                                                      marginTop: '0.15rem',
                                                      fontWeight: 500,
                                                      whiteSpace: 'nowrap',
                                                      overflow: 'hidden',
                                                      textOverflow: 'ellipsis'
                                                    }}>
                                                      {isPDF ? 'Dokumen PDF' : isImage ? 'Lampiran Gambar' : 'Berkas Lampiran'} {att.file_size ? `• ${(att.file_size / 1024).toFixed(0)} KB` : ''}
                                                    </div>
                                                  </div>
                                                </div>

                                                {/* Action Buttons Row */}
                                                <div style={{
                                                  display: 'grid',
                                                  gridTemplateColumns: '1fr 1fr',
                                                  gap: '0.5rem',
                                                  paddingTop: '0.55rem',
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
                                                      padding: '0.42rem 0.65rem',
                                                      borderRadius: '0.5rem',
                                                      backgroundColor: 'var(--primary)',
                                                      color: 'var(--on-primary, #ffffff)',
                                                      border: 'none',
                                                      fontSize: '0.74rem',
                                                      fontWeight: 700,
                                                      cursor: 'pointer',
                                                      boxShadow: '0 2px 8px var(--primary-glow, rgba(2, 132, 199, 0.35))',
                                                      transition: 'all 0.15s ease'
                                                    }}
                                                    title="Lihat Pratinjau Berkas"
                                                  >
                                                    <Eye size={13} strokeWidth={2.2} /> Preview
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={(e) => handleDownloadDocument(att, e)}
                                                    style={{
                                                      display: 'inline-flex',
                                                      alignItems: 'center',
                                                      justifyContent: 'center',
                                                      gap: '0.35rem',
                                                      padding: '0.42rem 0.65rem',
                                                      borderRadius: '0.5rem',
                                                      backgroundColor: 'var(--bg-deep)',
                                                      color: 'var(--text-primary)',
                                                      border: '1px solid var(--border-light)',
                                                      fontSize: '0.74rem',
                                                      fontWeight: 600,
                                                      cursor: 'pointer',
                                                      transition: 'all 0.15s ease'
                                                    }}
                                                    title="Unduh Berkas Langsung"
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
                              );
                            })}
                            <div ref={messagesEndRef} style={{ height: '4px' }} />
                          </div>

                          {/* Info Keputusan Banding atau Masa Sanggah saat status resolved */}
                          {(() => {
                            const isSelAppeal = ['appeal', 'compliance'].includes(String(selectedTicket.category || '').toLowerCase()) || String(selectedTicket.subject || '').toLowerCase().includes('banding');
                            const isSelRejected = selectedTicket.status === 'resolved' && isSelAppeal && selectedTicket.appeal_decision === 'rejected';
                            const isSelApproved = selectedTicket.status === 'resolved' && isSelAppeal && selectedTicket.appeal_decision === 'approved';
                            const isSelReadOnlyAppeal = selectedTicket.status === 'closed' || (selectedTicket.status === 'resolved' && isSelAppeal);

                            return (
                              <>
                                {selectedTicket.status === 'resolved' && isSelAppeal && (
                                  <div
                                    className="glass-panel"
                                    style={{
                                      padding: '0.75rem 1rem',
                                      borderRadius: '0.75rem',
                                      border: `1px solid ${isSelRejected ? 'rgba(225, 29, 72, 0.38)' : 'rgba(16, 185, 129, 0.35)'}`,
                                      background: isSelRejected ? 'rgba(225, 29, 72, 0.08)' : 'rgba(16, 185, 129, 0.06)',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      gap: '0.3rem',
                                      flexShrink: 0,
                                    }}
                                  >
                                    <span style={{ fontSize: '0.82rem', color: isSelRejected ? '#e11d48' : '#10b981', fontWeight: 800 }}>
                                      {isSelRejected
                                        ? 'Keputusan Banding: Ditolak (Riwayat Read-Only)'
                                        : isSelApproved
                                          ? 'Keputusan Banding: Diterima — Katalog Dipulihkan (Read-Only)'
                                          : 'Sesi Banding Selesai Diputuskan (Read-Only)'}
                                    </span>
                                    {isSelRejected && selectedTicket.decision_official_reason && (
                                      <span style={{ fontSize: '0.78rem', color: 'var(--text-primary)', lineHeight: 1.5 }}>
                                        Alasan Resmi: {selectedTicket.decision_official_reason}
                                      </span>
                                    )}
                                  </div>
                                )}

                                {selectedTicket.status === 'resolved' && !isSelAppeal && (
                                  <div className="glass-panel" style={{ padding: '0.7rem 1rem', borderRadius: '0.75rem', border: '1px solid rgba(16,185,129,0.35)', background: 'rgba(16,185,129,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexShrink: 0 }}>
                                    <span style={{ fontSize: '0.8rem', color: '#10b981', fontWeight: 700 }}>
                                      Tiket ini ditandai Selesai. Jika kendala masih berlanjut dalam masa sanggah 7 hari, kirim balasan di bawah untuk membuka kembali tiket otomatis.
                                    </span>
                                  </div>
                                )}

                                {!isSelReadOnlyAppeal ? (
                            <div
                              style={{
                                padding: '1rem 1.15rem',
                                borderRadius: '0.95rem',
                                border: '1px solid var(--border-light)',
                                backgroundColor: 'var(--bg-deep)',
                                boxShadow: '0 4px 20px -2px rgba(0, 0, 0, 0.05)',
                                marginTop: 'auto',
                                flexShrink: 0,
                                display: 'flex',
                                flexDirection: 'column',
                                transition: 'all 0.2s ease'
                              }}
                            >
                              
                              {/* Attached Screenshots Preview Chips */}
                              {ticketReplyAttachments.length > 0 && (
                                <div style={{
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  gap: '0.5rem',
                                  marginBottom: '0.75rem',
                                  padding: '0.55rem',
                                  borderRadius: '0.65rem',
                                  backgroundColor: 'var(--bg-card)',
                                  border: '1px solid var(--border-light)'
                                }}>
                                  {ticketReplyAttachments.map((att, idx) => {
                                    const isPDF = att.file_type === 'application/pdf' || att.file_name?.toLowerCase().endsWith('.pdf') || att.file_url?.toLowerCase().endsWith('.pdf');
                                    return (
                                    <div key={idx} style={{ position: 'relative', width: '56px', height: '56px', borderRadius: '0.5rem', overflow: 'hidden', border: '1.5px solid var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: isPDF ? 'rgba(239,68,68,0.1)' : 'var(--bg-card-hover)' }}>
                                      {isPDF ? (
                                        <FileText size={24} color="#ef4444" />
                                      ) : (
                                        <img src={supportAttachmentSrc(att)} alt="Thumbnail" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => setTicketReplyAttachments(prev => prev.filter((_: any, i: number) => i !== idx))}
                                        style={{
                                          position: 'absolute',
                                          top: '2px',
                                          right: '2px',
                                          width: '18px',
                                          height: '18px',
                                          borderRadius: '50%',
                                          backgroundColor: '#b91c1c',
                                          color: '#ffffff',
                                          border: 'none',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          fontSize: '0.65rem',
                                          cursor: 'pointer',
                                          padding: 0
                                        }}
                                        aria-label="Hapus lampiran"
                                      >
                                        <X size={11} />
                                      </button>
                                    </div>
                                  );})}
                                  <div style={{ display: 'flex', alignItems: 'center', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', paddingLeft: '0.25rem' }}>
                                    {ticketReplyAttachments.length} File terlampir
                                  </div>
                                </div>
                              )}

                              <textarea
                                ref={merchantTicketTextareaRef}
                                rows={1}
                                aria-label="Balasan pesan untuk Tim Support Catavor"
                                className="form-input"
                                placeholder="Ketik balasan pesan untuk Tim Support Catavor... (Enter untuk kirim, Shift+Enter baris baru)"
                                value={ticketReplyText}
                                onChange={(e) => setTicketReplyText(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    if ((ticketReplyText.trim() || ticketReplyAttachments.length > 0) && !isSubmittingReply) {
                                      document.getElementById('btn-desktop-merchant-send-reply')?.click();
                                    }
                                  }
                                }}
                                style={{
                                  width: '100%',
                                  backgroundColor: 'var(--bg-card)',
                                  color: 'var(--text-primary)',
                                  border: '1.5px solid var(--border-light)',
                                  borderRadius: '0.65rem',
                                  padding: '0.7rem 0.95rem',
                                  resize: 'none',
                                  marginBottom: '0.75rem',
                                  fontSize: '0.85rem',
                                  fontWeight: 500,
                                  minHeight: '42px',
                                  maxHeight: '140px',
                                  height: 'auto',
                                  lineHeight: 1.45,
                                  outline: 'none',
                                  boxSizing: 'border-box',
                                  transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
                                  overflowY: 'auto'
                                }}
                                onFocus={(e) => {
                                  e.currentTarget.style.borderColor = 'var(--primary)';
                                  e.currentTarget.style.boxShadow = '0 0 0 3px var(--primary-glow)';
                                }}
                                onBlur={(e) => {
                                  e.currentTarget.style.borderColor = 'var(--border-light)';
                                  e.currentTarget.style.boxShadow = 'none';
                                }}
                              />

                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                                  <input
                                    type="file"
                                    id="desktop-ticket-reply-file"
                                    multiple
                                    accept="image/png, image/jpeg, image/webp, application/pdf, .pdf"
                                    style={{ display: 'none' }}
                                    onChange={(e) => handleUploadSupportAttachment(e.target.files, true)}
                                  />
                                  <button
                                    type="button"
                                    disabled={isUploadingAttachment || ticketReplyAttachments.length >= 5}
                                    onClick={() => document.getElementById('desktop-ticket-reply-file')?.click()}
                                    style={{
                                      padding: '0.48rem 0.9rem',
                                      borderRadius: '0.55rem',
                                      fontSize: '0.78rem',
                                      fontWeight: 600,
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.45rem',
                                      backgroundColor: 'var(--btn-secondary-bg)',
                                      color: 'var(--btn-secondary-text)',
                                      border: '1px solid var(--btn-secondary-border)',
                                      cursor: isUploadingAttachment || ticketReplyAttachments.length >= 5 ? 'not-allowed' : 'pointer',
                                      opacity: isUploadingAttachment || ticketReplyAttachments.length >= 5 ? 0.6 : 1,
                                      transition: 'all 0.15s ease'
                                    }}
                                  >
                                    {isUploadingAttachment ? (
                                      <Loader size={14} className="animate-spin" />
                                    ) : (
                                      <Paperclip size={14} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                                    )}
                                    <span>Lampirkan Berkas / File</span>
                                  </button>
                                  <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontWeight: 600, userSelect: 'none' }}>
                                    Maks. 5 file (Foto/PDF, maks. 10MB/file)
                                  </span>
                                </div>

                                <button
                                  type="button"
                                  id="btn-desktop-merchant-send-reply"
                                  className="btn-primary"
                                  disabled={(!ticketReplyText.trim() && ticketReplyAttachments.length === 0) || isSubmittingReply}
                                  onClick={async () => {
                                    if (!ticketReplyText.trim() && ticketReplyAttachments.length === 0) return;
                                    setIsSubmittingReply(true);
                                    try {
                                      const res = await fetch(`${API_BASE}/support/tickets/${selectedTicket.id}/reply`, {
                                        method: 'POST',
                                        headers: {
                                          ...getAuthHeaders(),
                                          'Idempotency-Key': supportReplyIdemRef.current,
                                        },
                                        body: JSON.stringify({
                                          message: ticketReplyText.trim(),
                                          attachments: ticketReplyAttachments
                                        })
                                      });
                                      const data = await res.json();
                                      if (res.ok && data.success) {
                                        supportReplyIdemRef.current = generateSupportIdempotencyKey('rp');
                                        const createdMsg = data.data;
                                        setTicketReplyText('');
                                        setTicketReplyAttachments([]);
                                        showToast('Balasan Anda telah terkirim!');
                                        if (createdMsg) {
                                          const formatted = {
                                            id: createdMsg.id,
                                            sender: createdMsg.sender_type || 'user',
                                            sender_name: getChatFirstName(adminUser?.name || 'Pengelola'),
                                            message: createdMsg.message,
                                            timestamp: new Date(createdMsg.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
                                            read_at: createdMsg.read_at,
                                            attachments: Array.isArray(createdMsg.attachments) ? createdMsg.attachments : []
                                          };
                                          setSelectedTicket(prev => {
                                            if (!prev) return null;
                                            const current = prev.messages || [];
                                            if (!current.some((m: any) => m.id === formatted.id)) {
                                              return { ...prev, messages: [...current, formatted] };
                                            }
                                            return prev;
                                          });
                                        }
                                        fetchTicketDetails(selectedTicket.id);
                                        fetchSupportTickets(true);
                                      } else {
                                        showToast(data.message || 'Gagal mengirim balasan tiket.', 'error');
                                      }
                                    } catch {
                                      showToast('Koneksi terputus. Gagal mengirim balasan.', 'error');
                                    } finally {
                                      setIsSubmittingReply(false);
                                    }
                                  }}
                                  style={{
                                    padding: '0.48rem 1.25rem',
                                    borderRadius: '0.55rem',
                                    fontSize: '0.8rem',
                                    fontWeight: 700,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.45rem',
                                    boxShadow: (!ticketReplyText.trim() && ticketReplyAttachments.length === 0) || isSubmittingReply
                                      ? 'none'
                                      : '0 4px 14px var(--primary-glow)',
                                    opacity: (!ticketReplyText.trim() && ticketReplyAttachments.length === 0) || isSubmittingReply ? 0.6 : 1,
                                    cursor: (!ticketReplyText.trim() && ticketReplyAttachments.length === 0) || isSubmittingReply ? 'not-allowed' : 'pointer',
                                    transition: 'all 0.15s ease'
                                  }}
                                >
                                  {isSubmittingReply ? <Loader size={14} className="animate-spin" /> : <Send size={14} />}
                                  <span>Kirim Balasan</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="glass-panel" style={{ padding: '0.85rem 1rem', borderRadius: '0.85rem', textAlign: 'center', border: '1px solid rgba(100,116,139,0.35)', background: 'rgba(100,116,139,0.06)', marginTop: 'auto', flexShrink: 0 }}>
                              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 700 }}>
                                {selectedTicket.status === 'closed'
                                  ? 'Tiket ini telah ditutup permanen (Read-Only). Silakan buat tiket baru jika memiliki kendala lanjutan.'
                                  : 'Tiket banding ini sudah memiliki keputusan resmi Tim Kepatuhan (Read-Only).'}
                              </span>
                            </div>
                          )}
                              </>
                            );
                          })()}

                          {/* CSAT 1-Click Rating Widget (tampil saat status resolved atau closed) */}
                          {(selectedTicket.status === 'resolved' || selectedTicket.status === 'closed') && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', flexShrink: 0 }}>
                              {selectedTicket.rating ? (
                                <div className="glass-panel" style={{
                                  padding: '1rem 1.25rem',
                                  borderRadius: '0.85rem',
                                  border: '1px solid rgba(245, 158, 11, 0.35)',
                                  background: 'rgba(245, 158, 11, 0.06)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.5rem'
                                }}>
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                      <Star size={16} fill="#f59e0b" color="#f59e0b" /> Ulasan Kepuasan Layanan Anda:
                                    </span>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                                      {[1, 2, 3, 4, 5].map(star => (
                                        <Star
                                          key={star}
                                          size={16}
                                          fill={star <= (selectedTicket.rating || 0) ? '#f59e0b' : 'none'}
                                          color={star <= (selectedTicket.rating || 0) ? '#f59e0b' : 'var(--text-muted)'}
                                        />
                                      ))}
                                      <span style={{ fontSize: '0.85rem', fontWeight: 900, color: '#f59e0b', marginLeft: '0.35rem' }}>
                                        {selectedTicket.rating}/5
                                      </span>
                                    </div>
                                  </div>
                                  {selectedTicket.rating_comment && (
                                    <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)', fontStyle: 'italic', lineHeight: 1.45 }}>
                                      "{selectedTicket.rating_comment}"
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <div className="glass-panel" style={{
                                  padding: '1.15rem 1.35rem',
                                  borderRadius: '0.85rem',
                                  border: '1px solid rgba(245, 158, 11, 0.35)',
                                  background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.08) 0%, rgba(245, 158, 11, 0.02) 100%)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.75rem'
                                }}>
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                                    <div>
                                      <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                        Bagaimana kepuasan Anda terhadap bantuan tim kami?
                                      </h4>
                                      <p style={{ margin: '0.2rem 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                                        Beri bintang kepuasan 1-5 untuk membantu meningkatkan kualitas layanan Catavor.
                                      </p>
                                    </div>

                                    {/* Star Rating Buttons */}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                      {[1, 2, 3, 4, 5].map(star => {
                                        const isFilled = (csatHoverRating || csatRating) >= star;
                                        return (
                                          <button
                                            key={star}
                                            type="button"
                                            onClick={() => setCsatRating(star)}
                                            onMouseEnter={() => setCsatHoverRating(star)}
                                            onMouseLeave={() => setCsatHoverRating(0)}
                                            style={{
                                              background: 'none',
                                              border: 'none',
                                              cursor: 'pointer',
                                              padding: '0.2rem',
                                              transition: 'transform 0.1s ease',
                                              transform: (csatHoverRating || csatRating) >= star ? 'scale(1.15)' : 'scale(1)'
                                            }}
                                            title={`${star} Bintang`}
                                          >
                                            <Star
                                              size={24}
                                              fill={isFilled ? '#f59e0b' : 'none'}
                                              color={isFilled ? '#f59e0b' : 'var(--text-muted)'}
                                            />
                                          </button>
                                        );
                                      })}
                                      <span style={{ fontSize: '0.85rem', fontWeight: 900, color: '#f59e0b', marginLeft: '0.35rem' }}>
                                        {csatHoverRating || csatRating} / 5
                                      </span>
                                    </div>
                                  </div>

                                  <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center' }}>
                                    <input
                                      type="text"
                                      value={csatComment}
                                      onChange={(e) => setCsatComment(e.target.value)}
                                      placeholder="Tulis masukan singkat atau ulasan Anda (opsional)..."
                                      className="search-input"
                                      style={{ flex: 1, fontSize: '0.82rem', padding: '0.55rem 0.85rem' }}
                                    />
                                    <button
                                      type="button"
                                      disabled={isSubmittingCSAT}
                                      onClick={() => handleSubmitCSAT(selectedTicket.id)}
                                      style={{
                                        padding: '0.55rem 1.15rem',
                                        borderRadius: '0.6rem',
                                        backgroundColor: '#f59e0b',
                                        color: '#000000',
                                        fontWeight: 800,
                                        fontSize: '0.82rem',
                                        border: 'none',
                                        cursor: isSubmittingCSAT ? 'not-allowed' : 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.35rem',
                                        whiteSpace: 'nowrap'
                                      }}
                                    >
                                      {isSubmittingCSAT ? <Loader size={14} className="animate-spin" /> : <Star size={14} fill="#000000" />}
                                      <span>Kirim Ulasan</span>
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                        </div>
                      ) : (
                        <div key="desktop-ticket-empty" style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '3rem 2rem', color: 'var(--text-muted)' }}>
                          <HelpCircle size={48} style={{ color: 'var(--primary)', marginBottom: '1rem', opacity: 0.5 }} />
                          <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.5rem 0' }}>Pilih Tiket Support</h3>
                          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '0 0 1.25rem 0', maxWidth: '360px' }}>
                            Pilih salah satu tiket dari daftar di sebelah kiri untuk melihat pesan atau klik tombol di bawah untuk membuat tiket baru.
                          </p>
                          {isSuspendedAccount && activeAppeal ? (
                            <button
                              type="button"
                              className="btn-primary"
                              onClick={() => {
                                setSelectedTicket(activeAppeal);
                                fetchTicketDetails(activeAppeal.id);
                              }}
                              style={{ padding: '0.6rem 1.25rem', fontSize: '0.85rem', borderRadius: '0.65rem' }}
                            >
                              Buka Obrolan Banding (Tiket #{activeAppeal.id})
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn-primary"
                              onClick={() => {
                                if (isSuspendedAccount) {
                                  setNewTicketForm({
                                    subject: `Banding Kepatuhan: Peninjauan Pembekuan Profil Katalog (${settings.store_title || storeSlug || 'Katalog'})`,
                                    category: 'compliance',
                                    priority: 'high',
                                    message: `Halo Tim Kepatuhan & Bantuan Platform Catavor,\n\nSaya selaku pengelola profil katalog mengajukan permohonan peninjauan kembali atas penangguhan/pembekuan pada profil katalog kami:\n- Nama Profil Katalog: ${settings.store_title || '-'}\n- Status Terdeteksi: ${settings.dormancy_status || 'suspended'}\n\nKami siap memberikan bukti kepatuhan atau melakukan perbaikan katalog yang diperlukan sesuai panduan komunitas platform.\n\nTerima kasih atas perhatian dan dukungannya.`
                                  });
                                }
                                setTicketNewAttachments([]);
                                setShowCreateTicketModal(true);
                              }}
                              style={{ padding: '0.6rem 1.25rem', fontSize: '0.85rem', borderRadius: '0.65rem' }}
                            >
                              {isSuspendedAccount ? '+ Ajukan Banding Kepatuhan' : '+ Buat Tiket Support Baru'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                  </div>

                  {/* DESKTOP MODAL: CREATE TICKET WITH MULTI-IMAGE ATTACHMENT */}
                  {showCreateTicketModal && (() => {
                    const isSuspendedAccount = settings.dormancy_status === 'suspended' || settings.is_suspended;
                    const activeAppeal = isSuspendedAccount ? tickets.find(t => 
                      (t.category === 'catalog_help' || (t.subject || '').toLowerCase().includes('banding') || (t.subject || '').toLowerCase().includes('pembekuan') || (t.subject || '').toLowerCase().includes('suspend') || (t.category || '').toLowerCase() === 'compliance') &&
                      t.status !== 'closed' && t.status !== 'resolved'
                    ) : null;

                    return (
                      <div
                        onClick={() => setShowCreateTicketModal(false)}
                        style={{
                          position: 'fixed',
                          inset: 0,
                          backgroundColor: 'rgba(0,0,0,0.8)',
                          backdropFilter: 'blur(8px)',
                          WebkitBackdropFilter: 'blur(8px)',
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
                          aria-label="Buat tiket bantuan baru"
                          onClick={(e) => e.stopPropagation()}
                          className="glass-panel animate-scale-up"
                          style={{
                          width: '100%',
                          maxWidth: isSuspendedAccount && activeAppeal ? '480px' : '580px',
                          backgroundColor: 'var(--card-bg-gradient)',
                          borderRadius: '1.25rem',
                          padding: '1.75rem',
                          border: '1px solid var(--border-light)',
                          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.8)',
                          maxHeight: '92vh',
                          overflowY: 'auto'
                        }}>
                          {isSuspendedAccount && activeAppeal ? (
                            (() => {
                              setTimeout(() => {
                                setShowCreateTicketModal(false);
                                setSelectedTicket(activeAppeal);
                                fetchTicketDetails(activeAppeal.id);
                                setAdminTab('help');
                                const slug = storeSlug || getStoreSlug();
                                if (slug) window.history.pushState({}, '', `/${slug}/admin/help?ticket=${activeAppeal.id}`);
                              }, 20);

                              return (
                                <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '3.5rem 1rem', textAlign: 'center', gap: '0.75rem' }}>
                                  <div className="spinner" style={{ width: '28px', height: '28px' }} />
                                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                                    Membuka obrolan banding kepatuhan...
                                  </div>
                                </div>
                              );
                            })()
                          ) : (
                            <>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '0.85rem' }}>
                                <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                  {(settings.dormancy_status === 'suspended' || settings.is_suspended) ? (
                                    <>
                                      <Scale size={20} color="var(--primary)" /> Formulir Banding Kepatuhan
                                    </>
                                  ) : (
                                    <>
                                      <Plus size={20} color="var(--primary)" /> Buat Tiket Support Baru
                                    </>
                                  )}
                                </h3>
                          <button
                            type="button"
                            onClick={() => {
                              setShowCreateTicketModal(false);
                              if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
                                setAdminTab('items');
                                const slug = storeSlug || getStoreSlug();
                                if (slug) window.history.pushState({}, '', `/${slug}/admin`);
                              }
                            }}
                            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                          >
                            <X size={22} />
                          </button>
                        </div>

                        <form noValidate onSubmit={async (e) => {
                          e.preventDefault();
                          const isSuspendedAccount = settings.dormancy_status === 'suspended' || settings.is_suspended;
                          const finalSubject = (isSuspendedAccount && !newTicketForm.subject.trim())
                            ? `Banding Kepatuhan: Peninjauan Pembekuan Profil Katalog (${settings.store_title || storeSlug || 'Katalog'})`
                            : newTicketForm.subject.trim();
                          const finalMessage = (isSuspendedAccount && !newTicketForm.message.trim())
                            ? `Halo Tim Kepatuhan & Bantuan Platform Catavor,\n\nSaya selaku pengelola profil katalog mengajukan permohonan peninjauan kembali atas penangguhan/pembekuan pada profil katalog kami:\n- Nama Profil Katalog: ${settings.store_title || '-'}\n- Status Terdeteksi: ${settings.dormancy_status || 'suspended'}\n\nKami siap memberikan bukti kepatuhan atau melakukan perbaikan katalog yang diperlukan sesuai panduan komunitas platform.\n\nTerima kasih atas perhatian dan dukungannya.`
                            : newTicketForm.message.trim();

                          const validation = validateSupportTicketFields({
                            subject: finalSubject,
                            message: finalMessage,
                          });
                          if (!validation.valid) {
                            setTicketFieldErrors(validation.errors);
                            if (validation.firstErrorKey) {
                              focusFieldByKey(`ticket_${validation.firstErrorKey}`, document);
                            }
                            showToast('Mohon lengkapi judul kendala dan rincian pesan terlebih dahulu.', 'error');
                            return;
                          }
                          setTicketFieldErrors({});

                          setIsSubmittingTicket(true);
                          try {
                            const res = await fetch(`${API_BASE}/support/tickets`, {
                              method: 'POST',
                              headers: {
                                ...getAuthHeaders(),
                                'Idempotency-Key': supportCreateIdemRef.current,
                              },
                              body: JSON.stringify({
                                store_slug: (storeSlug || getStoreSlug() || resolveActiveStoreSlug()) || undefined,
                                subject: finalSubject,
                                category: isSuspendedAccount ? 'compliance' : newTicketForm.category,
                                priority: isSuspendedAccount ? 'high' : newTicketForm.priority,
                                message: finalMessage,
                                attachments: ticketNewAttachments
                              })
                            });
                            const data = await res.json();
                            if (res.ok && data.success && data.data) {
                              supportCreateIdemRef.current = generateSupportIdempotencyKey('tk');
                              showToast((settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'Permohonan banding kepatuhan berhasil dikirim!' : 'Tiket bantuan berhasil dikirim!');
                              const normalizedCreated = normalizeSupportTicket(data.data, adminUser?.name, { isViewed: true });
                              setShowCreateTicketModal(false);
                              setTickets((prev: any[]) => [normalizedCreated, ...prev.filter((t: any) => t.id !== normalizedCreated.id)]);
                              setSelectedTicket(normalizedCreated);
                              setNewTicketForm({ subject: '', category: 'technical', priority: 'medium', message: '' });
                              setTicketNewAttachments([]);
                              setTicketPage(1);
                              fetchSupportTickets(true, 1);
                              fetchTicketDetails(normalizedCreated.id);
                              const slug = storeSlug || getStoreSlug();
                              if (slug) window.history.pushState({}, '', `/${slug}/admin/help?ticket=${normalizedCreated.id}`);
                            } else {
                              showToast(data.message || 'Gagal membuat tiket bantuan.', 'error');
                            }
                          } catch {
                            showToast('Koneksi terputus. Gagal mengirim tiket bantuan.', 'error');
                          } finally {
                            setIsSubmittingTicket(false);
                          }
                        }} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

                          <div className="form-group" data-field-key="ticket_subject">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                              <label className="form-label" style={{ margin: 0 }}>Judul Kendala / Subjek *</label>
                              {!(settings.dormancy_status === 'suspended' || settings.is_suspended) && (
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                                  {newTicketForm.subject.length}/200
                                </span>
                              )}
                            </div>
                            <input
                              type="text"
                              maxLength={200}
                              className="form-input"
                              placeholder="Contoh: Pembayaran Upgrade Paket Pro Belum Terverifikasi"
                              value={
                                (settings.dormancy_status === 'suspended' || settings.is_suspended)
                                  ? (newTicketForm.subject || `Banding Kepatuhan: Peninjauan Pembekuan Profil Katalog (${settings.store_title || storeSlug || 'Katalog'})`)
                                  : newTicketForm.subject
                              }
                              onChange={(e) => {
                                if (!(settings.dormancy_status === 'suspended' || settings.is_suspended)) {
                                  setNewTicketForm({ ...newTicketForm, subject: e.target.value });
                                  if (ticketFieldErrors.subject) setTicketFieldErrors(prev => ({ ...prev, subject: undefined }));
                                }
                              }}
                              readOnly={settings.dormancy_status === 'suspended' || settings.is_suspended}
                              style={
                                (settings.dormancy_status === 'suspended' || settings.is_suspended)
                                  ? {
                                      backgroundColor: 'var(--bg-deep)',
                                      cursor: 'not-allowed',
                                      color: 'var(--text-primary)',
                                      fontWeight: 700,
                                      border: '1px solid var(--border-light)'
                                    }
                                  : catalogInvalidInputStyle(ticketFieldErrors.subject)
                              }
                            />
                            <CatalogFieldError message={ticketFieldErrors.subject} />
                            {!(settings.dormancy_status === 'suspended' || settings.is_suspended) && (
                              <div style={{ marginTop: '0.55rem' }}>
                                <HelpDeflectionSuggestions subject={newTicketForm.subject} formFactor="desktop" />
                              </div>
                            )}
                          </div>

                          {(settings.dormancy_status === 'suspended' || settings.is_suspended) ? (
                            <div style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '1rem',
                              padding: '0.85rem 1.15rem',
                              borderRadius: '0.75rem',
                              backgroundColor: 'rgba(239, 68, 68, 0.05)',
                              border: '1px solid rgba(239, 68, 68, 0.18)'
                            }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                                <ShieldAlert size={18} style={{ color: '#ef4444', flexShrink: 0 }} />
                                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                                  Kategori:
                                </span>
                                <span style={{ fontSize: '0.86rem', fontWeight: 800, color: '#ef4444' }}>
                                  Banding Kepatuhan & Akun
                                </span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
                                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                                  Prioritas:
                                </span>
                                <span style={{
                                  fontSize: '0.75rem',
                                  fontWeight: 800,
                                  padding: '0.22rem 0.65rem',
                                  borderRadius: '999px',
                                  backgroundColor: 'rgba(245, 158, 11, 0.15)',
                                  color: '#f59e0b',
                                  border: '1px solid rgba(245, 158, 11, 0.35)',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem'
                                }}>
                                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#f59e0b' }} />
                                  Tinggi
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                              <div className="form-group">
                                <label className="form-label">Kategori *</label>
                                <DesktopCustomSelect
                                  value={newTicketForm.category}
                                  onChange={(val) => setNewTicketForm({ ...newTicketForm, category: val })}
                                  options={SUPPORT_TICKET_CATEGORIES.filter((opt) => opt.value !== 'compliance').map((opt) => ({ value: opt.value, label: opt.label }))}
                                  ariaLabel="Kategori Tiket"
                                />
                              </div>

                              <div className="form-group">
                                <label className="form-label">Tingkat Urgensi *</label>
                                <DesktopCustomSelect
                                  value={newTicketForm.priority}
                                  onChange={(val) => setNewTicketForm({ ...newTicketForm, priority: val })}
                                  options={SUPPORT_TICKET_PRIORITIES.map((opt) => ({ value: opt.value, label: opt.label }))}
                                  ariaLabel="Tingkat Urgensi Tiket"
                                />
                              </div>
                            </div>
                          )}

                          <div className="form-group" data-field-key="ticket_message">
                            <label className="form-label">Detail Pesan & Pertanyaan *</label>
                            <textarea
                              rows={(settings.dormancy_status === 'suspended' || settings.is_suspended) ? 6 : 4}
                              className="form-input"
                              placeholder={(settings.dormancy_status === 'suspended' || settings.is_suspended) ? "Tuliskan rincian klarifikasi atau kronologi banding Anda..." : "Jelaskan detail pertanyaan atau kendala Anda selengkap mungkin..."}
                              value={newTicketForm.message}
                              onChange={(e) => {
                                setNewTicketForm({ ...newTicketForm, message: e.target.value });
                                if (ticketFieldErrors.message) setTicketFieldErrors(prev => ({ ...prev, message: undefined }));
                              }}
                              style={{ resize: 'vertical', minHeight: (settings.dormancy_status === 'suspended' || settings.is_suspended) ? '130px' : '90px', ...catalogInvalidInputStyle(ticketFieldErrors.message) }}
                            />
                            <CatalogFieldError message={ticketFieldErrors.message} />
                            {(settings.dormancy_status === 'suspended' || settings.is_suspended) && (
                              <p style={{ margin: '0.45rem 0 0 0', fontSize: '0.74rem', color: 'var(--text-muted)', lineHeight: 1.45, display: 'flex', alignItems: 'flex-start', gap: '0.35rem' }}>
                                <Info size={14} style={{ flexShrink: 0, marginTop: '2px', color: 'var(--primary)' }} />
                                <em>Anda dapat menyesuaikan atau menambahkan poin klarifikasi, kronologi kejadian, atau nomor izin usaha pada draf pesan di atas untuk mempercepat verifikasi tim kepatuhan.</em>
                              </p>
                            )}
                          </div>

                          {/* SCREENSHOT ATTACHMENTS SECTION */}
                          <div className="form-group" style={{ backgroundColor: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: '0.85rem', border: '1px solid var(--border-light)' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
                              <label className="form-label" style={{ margin: 0, fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                                {(settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'Berkas & Bukti Pendukung (Opsional)' : 'Lampiran Berkas (Opsional)'}
                                <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontWeight: 500, marginLeft: '0.45rem' }}>
                                  ({ticketNewAttachments.length}/5 berkas)
                                </span>
                              </label>

                              <input
                                type="file"
                                id="desktop-ticket-new-file"
                                multiple
                                accept="image/png, image/jpeg, image/webp, application/pdf, .pdf"
                                style={{ display: 'none' }}
                                onChange={(e) => handleUploadSupportAttachment(e.target.files, false)}
                              />
                              <button
                                type="button"
                                className="btn-secondary"
                                disabled={isUploadingAttachment || ticketNewAttachments.length >= 5}
                                onClick={() => document.getElementById('desktop-ticket-new-file')?.click()}
                                style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem', borderRadius: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                              >
                                {isUploadingAttachment ? <Loader size={13} className="animate-spin" /> : <Upload size={13} />}
                                <span>+ Unggah File</span>
                              </button>
                            </div>

                            {ticketNewAttachments.length > 0 ? (
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: '0.65rem' }}>
                                {ticketNewAttachments.map((att, idx) => {
                                  const isPDF = att.file_type === 'application/pdf' || att.file_name?.toLowerCase().endsWith('.pdf') || att.file_url?.toLowerCase().endsWith('.pdf');
                                  return (
                                  <div key={idx} style={{ position: 'relative', width: '100%', aspectRatio: '1', borderRadius: '0.6rem', overflow: 'hidden', border: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: isPDF ? 'rgba(239,68,68,0.1)' : 'transparent' }}>
                                    {isPDF ? (
                                      <FileText size={32} color="#ef4444" />
                                    ) : (
                                      <img src={supportAttachmentSrc(att)} alt="Lampiran Berkas" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => setTicketNewAttachments(prev => prev.filter((_: any, i: number) => i !== idx))}
                                      style={{
                                        position: 'absolute',
                                        top: '3px',
                                        right: '3px',
                                        width: '20px',
                                        height: '20px',
                                        borderRadius: '50%',
                                        backgroundColor: 'rgba(185, 28, 28, 0.92)',
                                        color: '#ffffff',
                                        border: 'none',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontSize: '0.7rem',
                                        cursor: 'pointer',
                                        padding: 0
                                      }}
                                      aria-label="Hapus lampiran"
                                    >
                                      <X size={12} />
                                    </button>
                                  </div>
                                  );})}
                              </div>
                            ) : (
                              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
                                {(settings.dormancy_status === 'suspended' || settings.is_suspended)
                                  ? 'Unggah dokumen pendukung (Surat Izin Usaha, Foto Fisik Toko/Stok, atau Bukti Klarifikasi) untuk memperkuat permohonan banding.'
                                  : 'Belum ada berkas yang dilampirkan. Anda dapat mengunggah hingga 5 file pendukung format Foto (JPG/PNG/WEBP) atau Dokumen (PDF) maks. 10MB per file.'}
                              </p>
                            )}
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={() => {
                                setShowCreateTicketModal(false);
                                if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
                                  setAdminTab('items');
                                  const slug = storeSlug || getStoreSlug();
                                  if (slug) window.history.pushState({}, '', `/${slug}/admin`);
                                }
                              }}
                              style={{ padding: '0.65rem 1.25rem', borderRadius: '0.6rem', fontSize: '0.85rem' }}
                            >
                              Batal
                            </button>
                            <button
                              type="submit"
                              className="btn-primary"
                              disabled={isSubmittingTicket}
                              style={{ padding: '0.65rem 1.5rem', borderRadius: '0.6rem', fontSize: '0.85rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.45rem' }}
                            >
                              {isSubmittingTicket ? <Loader size={15} className="animate-spin" /> : <Send size={15} />}
                              <span>{(settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'Kirim Berkas Banding' : 'Kirim Tiket Support'}</span>
                            </button>
                          </div>
                          </form>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })()}

                  {/* Official Contact Modal (Desktop) */}
                  <OfficialContactModal
                    isOpen={showOfficialContactModal}
                    onClose={() => setShowOfficialContactModal(false)}
                    showToast={showToast}
                    platformSettings={platformSettings}
                  />

                  {/* Confirm Close Ticket Modal (Desktop) */}
                  {confirmCloseTicketOpen && selectedTicket && createPortal(
                    <div
                      onClick={() => { if (!isClosingTicket) setConfirmCloseTicketOpen(false); }}
                      style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'rgba(0,0,0,0.68)',
                        backdropFilter: 'blur(6px)',
                        WebkitBackdropFilter: 'blur(6px)',
                        zIndex: 99999,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '1.5rem'
                      }}
                    >
                      <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="desktop-close-ticket-title"
                        onClick={(e) => e.stopPropagation()}
                        className="glass-panel animate-scale-up"
                        style={{
                          width: '100%',
                          maxWidth: '440px',
                          backgroundColor: 'var(--bg-card)',
                          borderRadius: '1rem',
                          border: '1px solid var(--border-light)',
                          boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
                          padding: '1.5rem',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '1rem'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                            <div style={{ width: '38px', height: '38px', borderRadius: '0.65rem', backgroundColor: 'rgba(16, 185, 129, 0.14)', border: '1px solid rgba(16, 185, 129, 0.3)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                              <CheckCircle2 size={20} />
                            </div>
                            <h4 id="desktop-close-ticket-title" style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                              Tandai Tiket Selesai?
                            </h4>
                          </div>
                          <button
                            type="button"
                            disabled={isClosingTicket}
                            onClick={() => setConfirmCloseTicketOpen(false)}
                            aria-label="Tutup dialog"
                            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0.25rem' }}
                          >
                            <X size={18} />
                          </button>
                        </div>
                        <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                          Tiket <strong style={{ color: 'var(--text-primary)' }}>#{selectedTicket.ticket_number || selectedTicket.id}</strong> akan ditutup permanen (Read-Only). Setelah ditutup, Anda dapat memberikan penilaian layanan.
                        </p>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', paddingTop: '0.25rem' }}>
                          <button
                            type="button"
                            className="btn-secondary"
                            disabled={isClosingTicket}
                            onClick={() => setConfirmCloseTicketOpen(false)}
                            style={{ padding: '0.55rem 1.1rem', borderRadius: '0.55rem', fontSize: '0.82rem', fontWeight: 700 }}
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            className="btn-primary"
                            disabled={isClosingTicket}
                            onClick={handleConfirmCloseTicket}
                            style={{ padding: '0.55rem 1.15rem', borderRadius: '0.55rem', fontSize: '0.82rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#059669' }}
                          >
                            {isClosingTicket ? <Loader size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                            <span>Ya, Tutup Tiket</span>
                          </button>
                        </div>
                      </div>
                    </div>,
                    document.body
                  )}
                </div>
              );
            })()}
            </ErrorBoundary>
              )
  );
};
