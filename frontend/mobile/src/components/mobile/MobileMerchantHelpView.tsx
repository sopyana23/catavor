import { MerchantPageLoading } from '../../../../shared/navigation/MerchantPageBoundary';
import { ErrorBoundary } from '../ErrorBoundary';
import { Headphones, Store, User, Tag, Bot, ShieldCheck, Paperclip, FileText, Image, Eye, Download, Star, Loader, Send, Scale, MessageSquare, ShieldAlert, HelpCircle, ChevronDown, AlertCircle, Info, Upload, Search, Plus, Check, CheckCircle2, X } from 'lucide-react';
import { getChatFirstName, resolveActiveStoreSlug } from '../../utils/mobileAppConstants';
import { API_BASE } from '../../utils/apiClient';
import { useModalBackHandler } from '../../utils/navigation';
import { HelpDeflectionSuggestions, SharedHelpKnowledgeBase } from '../../../../shared/support/SharedHelpKnowledgeBase';
import { validateSupportTicketFields, focusFieldByKey } from '../../../../shared/validation/commonFormValidation';
import { CatalogFieldError } from '../../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../../shared/catalog/catalogFieldValidationStyles';
import { generateSupportIdempotencyKey, normalizeSupportTicket, resolveTicketStoreTitle, resolveTicketMessageCount } from '../../../../shared/support/supportHelpers';
import React from 'react';
import { createPortal } from 'react-dom';

const OfficialContactSheet = React.lazy(() => import('../OfficialContactSheet').then((m) => ({ default: m.OfficialContactSheet })));

export interface MobileMerchantHelpViewProps {
  ctx: Record<string, any>;
}

export const MobileMerchantHelpView: React.FC<MobileMerchantHelpViewProps> = ({ ctx }) => {
  const {
    TICKET_CATEGORIES,
    TICKET_PRIORITIES,
    adminSubTab,
    adminUser,
    csatComment,
    csatHoverRating,
    csatRating,
    fetchSupportTickets,
    fetchTicketDetails,
    filteredTickets,
    getAuthHeaders,
    getStoreSlug,
    getTicketCategoryLabel,
    getTicketCategoryMeta,
    getTicketPriorityLabel,
    getTicketPriorityMeta,
    getTicketStatusBadge,
    handleDownloadDocument,
    handleSubmitCSAT,
    handleUploadSupportAttachment,
    isCreatingTicket,
    isSubmittingCSAT,
    isSubmittingReply,
    isSubmittingTicket,
    isSuspendedAccountState,
    isUploadingAttachment,
    loadingTickets,
    markTicketIdRead,
    messagesEndRef,
    newTicketForm,
    openDocumentPreview,
    platformSettings,
    readTicketIds,
    selectedTicket,
    setAdminSubTab,
    setCrudDropdownPicker,
    setCsatComment,
    setCsatRating,
    setIsCreatingTicket,
    setIsSubmittingReply,
    setIsSubmittingTicket,
    setNewTicketForm,
    setSelectedTicket,
    setShowOfficialContactSheet,
    setTicketFieldErrors,
    setTicketFilter,
    setTicketNewAttachments,
    setTicketPage,
    setTicketReplyAttachments,
    setTicketReplyText,
    setTicketSearch,
    setTickets,
    settings,
    showOfficialContactSheet,
    showToast,
    storeSlug,
    supportAttachmentSrc,
    supportCreateIdemRef,
    supportReplyIdemRef,
    ticketFieldErrors,
    ticketFilter,
    ticketMetrics,
    ticketNewAttachments,
    ticketPage,
    ticketReplyAttachments,
    ticketReplyText,
    ticketSearch,
    ticketTotalItems,
    ticketTotalPages,
    tickets,
  } = ctx;

  const [confirmCloseTicketOpen, setConfirmCloseTicketOpen] = React.useState(false);
  const [isClosingTicket, setIsClosingTicket] = React.useState(false);
  const [closeSheetClosing, setCloseSheetClosing] = React.useState(false);
  const [closeSheetDragY, setCloseSheetDragY] = React.useState(0);
  const [isCloseSheetDragging, setIsCloseSheetDragging] = React.useState(false);
  const closeDragStartYRef = React.useRef(0);

  const isAppealFormContext = Boolean(
    settings?.dormancy_status === 'suspended' ||
    settings?.is_suspended ||
    newTicketForm?.category === 'compliance'
  );
  const activeAppealSlug = String(storeSlug || getStoreSlug?.() || settings?.slug || 'default').toLowerCase();
  const appealDraftStorageKey = `catavor_appeal_draft_${activeAppealSlug}`;
  const [savedDraftKey, setSavedDraftKey] = React.useState<string | null>(null);
  const activeDraftKey = isCreatingTicket && isAppealFormContext ? appealDraftStorageKey : null;
  const appealDraftSavedLocal = activeDraftKey !== null && savedDraftKey === activeDraftKey;
  if (savedDraftKey && savedDraftKey !== activeDraftKey) setSavedDraftKey(null);

  React.useEffect(() => {
    if (!activeDraftKey) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const message = localStorage.getItem(activeDraftKey);
        if (message?.trim()) {
          setNewTicketForm((prev: any) => ({ ...prev, message }));
          setSavedDraftKey(activeDraftKey);
        }
      } catch { /* Storage can be unavailable in private browsing. */ }
    });
    return () => { cancelled = true; };
  }, [activeDraftKey, setNewTicketForm]);

  const saveAppealDraft = (message: string) => {
    if (!activeDraftKey) return;
    try {
      if (message.trim()) localStorage.setItem(activeDraftKey, message);
      else localStorage.removeItem(activeDraftKey);
      setSavedDraftKey(message.trim() ? activeDraftKey : null);
    } catch {
      setSavedDraftKey(null);
    }
  };

  const triggerCloseTicketSheetDismiss = React.useCallback(() => {
    if (isClosingTicket || closeSheetClosing) return;
    setCloseSheetClosing(true);
    window.setTimeout(() => {
      setConfirmCloseTicketOpen(false);
      setCloseSheetClosing(false);
      setCloseSheetDragY(0);
    }, 260);
  }, [isClosingTicket, closeSheetClosing]);

  useModalBackHandler({
    isOpen: confirmCloseTicketOpen,
    onClose: triggerCloseTicketSheetDismiss,
    modalId: 'mobile-close-ticket-sheet'
  });

  const handleConfirmCloseTicketMobile = React.useCallback(async () => {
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
        setCloseSheetClosing(false);
        setCloseSheetDragY(0);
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
  }, [selectedTicket, isClosingTicket, getAuthHeaders, showToast, setSelectedTicket, setTickets, fetchTicketDetails, fetchSupportTickets]);

  if (loadingTickets && tickets.length === 0 && ticketPage === 1 && ticketFilter === 'all' &&
      !ticketSearch && !(selectedTicket || isCreatingTicket || isSuspendedAccountState)) {
    return <MerchantPageLoading />;
  }

  return (
    <>
      {adminSubTab === 'help' && (
                                <ErrorBoundary sectionName="Pusat Bantuan & Tiket">
                                <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', paddingTop: '0.25rem' }}>

                                  {/* VIEW A: TICKET DETAIL & THREAD */}
                                  {selectedTicket ? (
                                    <div key={`mobile-ticket-detail-${selectedTicket.id}`} style={{
                                      display: 'flex',
                                      flexDirection: 'column',
                                      gap: '0.65rem',
                                      paddingBottom: (selectedTicket.status !== 'resolved' && selectedTicket.status !== 'closed')
                                        ? (ticketReplyAttachments.length > 0 ? '112px' : '56px')
                                        : '0.5rem'
                                    }}>
                                      {/* Ticket Details Header & Status Bar */}
                                      <div className="glass-panel" style={{
                                        padding: '0.95rem 1rem',
                                        borderRadius: '0.9rem',
                                        border: '1px solid var(--border-light)',
                                        background: 'var(--bg-card)',
                                        boxShadow: '0 2px 10px rgba(0, 0, 0, 0.03)',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '0.65rem'
                                      }}>
                                        {/* Top Line: Ticket Number + Badges */}
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                                          <div style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '0.35rem',
                                            backgroundColor: 'var(--primary-glow)',
                                            padding: '0.22rem 0.6rem',
                                            borderRadius: '0.5rem',
                                            border: '1px solid var(--primary-glow-strong, var(--border-light))'
                                          }}>
                                            <span style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--primary)', fontFamily: 'monospace', letterSpacing: '0.03em' }}>
                                              {selectedTicket.ticket_number || `TCK-#${selectedTicket.id}`}
                                            </span>
                                          </div>

                                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                                            <button
                                              type="button"
                                              onClick={() => setShowOfficialContactSheet(true)}
                                              style={{
                                                padding: '0.2rem 0.55rem',
                                                borderRadius: '999px',
                                                backgroundColor: 'var(--bg-deep)',
                                                border: '1px solid var(--border-light)',
                                                color: 'var(--text-secondary)',
                                                fontSize: '0.66rem',
                                                fontWeight: 700,
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '0.25rem',
                                                cursor: 'pointer'
                                              }}
                                              title="Hubungi Kontak Resmi Platform"
                                            >
                                              <Headphones size={11} color="var(--primary)" />
                                              <span>Kontak Resmi</span>
                                            </button>
                                            {selectedTicket.status !== 'closed' && selectedTicket.status !== 'resolved' && (
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setCloseSheetDragY(0);
                                                  setCloseSheetClosing(false);
                                                  setConfirmCloseTicketOpen(true);
                                                }}
                                                style={{
                                                  padding: '0.2rem 0.55rem',
                                                  borderRadius: '999px',
                                                  backgroundColor: 'rgba(16, 185, 129, 0.12)',
                                                  border: '1px solid rgba(16, 185, 129, 0.35)',
                                                  color: 'var(--status-success-text, #047857)',
                                                  fontSize: '0.66rem',
                                                  fontWeight: 700,
                                                  display: 'inline-flex',
                                                  alignItems: 'center',
                                                  gap: '0.25rem',
                                                  cursor: 'pointer'
                                                }}
                                                title="Tandai tiket selesai & tutup"
                                              >
                                                <CheckCircle2 size={11} />
                                                <span>Tandai Selesai</span>
                                              </button>
                                            )}

                                            {/* Priority Badge */}
                                            {(() => {
                                              const pMeta = getTicketPriorityMeta(selectedTicket.priority);
                                              return (
                                                <span style={{
                                                  fontSize: '0.66rem',
                                                  fontWeight: 700,
                                                  padding: '0.2rem 0.55rem',
                                                  borderRadius: '999px',
                                                  backgroundColor: pMeta.bg,
                                                  color: pMeta.color,
                                                  border: `1px solid ${pMeta.border}`,
                                                  whiteSpace: 'nowrap',
                                                  display: 'inline-flex',
                                                  alignItems: 'center',
                                                  gap: '0.25rem'
                                                }}>
                                                  <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: pMeta.color }}></span>
                                                  {pMeta.label}
                                                </span>
                                              );
                                            })()}

                                            {/* Status Badge */}
                                            {(() => {
                                              const sMeta = getTicketStatusBadge(selectedTicket.status, selectedTicket.appeal_decision);
                                              return (
                                                <span style={{
                                                  fontSize: '0.66rem',
                                                  fontWeight: 800,
                                                  padding: '0.2rem 0.6rem',
                                                  borderRadius: '999px',
                                                  backgroundColor: sMeta.bg,
                                                  color: sMeta.color,
                                                  border: `1px solid ${sMeta.border}`,
                                                  whiteSpace: 'nowrap',
                                                  display: 'inline-flex',
                                                  alignItems: 'center',
                                                  gap: '0.25rem'
                                                }}>
                                                  {sMeta.statusIcon === 'check' ? <Check size={11} /> : sMeta.statusIcon === 'closed' ? <X size={11} /> : <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: 'currentColor' }} />}
                                                  <span>{sMeta.label}</span>
                                                </span>
                                              );
                                            })()}
                                          </div>
                                        </div>

                                        {/* Middle Line: Subject */}
                                        <h3 style={{
                                          fontSize: '1rem',
                                          fontWeight: 800,
                                          color: 'var(--text-primary)',
                                          margin: 0,
                                          lineHeight: 1.35,
                                          wordBreak: 'break-word'
                                        }}>
                                          {selectedTicket.subject}
                                        </h3>

                                        {/* Bottom Line: Metadata Chips */}
                                        <div style={{
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: '0.45rem',
                                          flexWrap: 'wrap',
                                          paddingTop: '0.45rem',
                                          borderTop: '1px solid var(--border-light)',
                                          fontSize: '0.68rem'
                                        }}>
                                          {selectedTicket.store && (
                                            <span style={{
                                              fontWeight: 700,
                                              padding: '0.15rem 0.5rem',
                                              borderRadius: '0.4rem',
                                              backgroundColor: 'rgba(14, 165, 233, 0.1)',
                                              color: '#0284c7',
                                              border: '1px solid rgba(14, 165, 233, 0.25)',
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              gap: '0.3rem'
                                            }}>
                                              <Store size={11} color="#0284c7" />
                                              <span>{selectedTicket.store.name}</span>
                                              <span style={{
                                                fontSize: '0.55rem',
                                                padding: '0.06rem 0.35rem',
                                                borderRadius: '3px',
                                                background: ['enterprise', 'pro_business'].includes(selectedTicket.store.plan || '')
                                                  ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)'
                                                  : ['pro', 'pro_starter'].includes(selectedTicket.store.plan || '')
                                                    ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)'
                                                    : 'rgba(148, 163, 184, 0.2)',
                                                color: ['enterprise', 'pro_business', 'pro', 'pro_starter'].includes(selectedTicket.store.plan || '') ? '#ffffff' : 'var(--text-secondary)',
                                                fontWeight: 800,
                                                letterSpacing: '0.03em',
                                                boxShadow: ['enterprise', 'pro_business'].includes(selectedTicket.store.plan || '')
                                                  ? '0 1px 3px rgba(217, 119, 6, 0.35)'
                                                  : ['pro', 'pro_starter'].includes(selectedTicket.store.plan || '')
                                                    ? '0 1px 3px rgba(2, 132, 199, 0.3)'
                                                    : 'none'
                                              }}>
                                                {String(selectedTicket.store.plan || 'FREE').toUpperCase()}
                                              </span>
                                            </span>
                                          )}

                                          {adminUser && (
                                            <span style={{
                                              fontWeight: 600,
                                              padding: '0.15rem 0.5rem',
                                              borderRadius: '0.4rem',
                                              backgroundColor: 'var(--bg-card-hover, rgba(0,0,0,0.03))',
                                              color: 'var(--text-secondary)',
                                              border: '1px solid var(--border-light)',
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              gap: '0.25rem'
                                            }}>
                                              <User size={10} style={{ color: 'var(--text-muted)' }} />
                                              {adminUser.name || 'Pengelola'}
                                            </span>
                                          )}

                                          {(() => {
                                            const catMeta = getTicketCategoryMeta(selectedTicket.category);
                                            return (
                                              <span style={{
                                                fontWeight: 700,
                                                padding: '0.15rem 0.5rem',
                                                borderRadius: '0.4rem',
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

                                          <span style={{ color: 'var(--text-muted)', fontWeight: 500, fontSize: '0.64rem' }}>
                                            {selectedTicket.created_at}
                                          </span>
                                        </div>
                                      </div>

                                      {/* Discussion Thread Messages */}
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
                                        {selectedTicket.messages.map((msg: any) => {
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
                                                  margin: '0.25rem 0'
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
                                                  background: 'rgba(56, 189, 248, 0.08)',
                                                  border: '1px solid rgba(56, 189, 248, 0.3)',
                                                  color: 'var(--text-primary)',
                                                  boxShadow: '0 2px 10px rgba(0,0,0,0.08)'
                                                }}>
                                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.35rem' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                                      <Bot size={14} color="#38bdf8" />
                                                      <strong style={{ fontSize: '0.74rem', color: '#38bdf8', fontWeight: 800 }}>
                                                        Sistem Otomatis Catavor
                                                      </strong>
                                                    </div>
                                                    <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>{msg.timestamp}</span>
                                                  </div>
                                                  <p style={{ fontSize: '0.82rem', color: 'var(--text-primary)', margin: 0, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word', overflowWrap: 'anywhere', wordWrap: 'break-word' }}>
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
                                                maxWidth: '88%',
                                                minWidth: (msg.attachments && msg.attachments.length > 0) ? '250px' : undefined,
                                                boxSizing: 'border-box',
                                                overflowWrap: 'anywhere',
                                                wordBreak: 'break-word',
                                                padding: '0.9rem 1.05rem',
                                                borderRadius: isUser ? '1.1rem 1.1rem 0.25rem 1.1rem' : '1.1rem 1.1rem 1.1rem 0.25rem',
                                                background: isUser ? 'linear-gradient(135deg, var(--primary) 0%, var(--primary-hover, var(--primary)) 100%)' : 'var(--bg-card, rgba(15, 23, 42, 0.95))',
                                                color: isUser ? '#ffffff' : 'var(--text-primary)',
                                                border: isUser ? '1px solid rgba(255, 255, 255, 0.2)' : '1px solid var(--border-light)',
                                                boxShadow: isUser ? '0 4px 16px var(--primary-glow, rgba(0,0,0,0.25))' : '0 4px 16px rgba(0,0,0,0.1)'
                                              }}>
                                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.38rem' }}>
                                                  <strong style={{ fontSize: '0.78rem', color: isUser ? '#ffffff' : 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.3rem', fontWeight: 800 }}>
                                                    {!isUser && <ShieldCheck size={14} color="var(--primary)" />}
                                                    {isUser
                                                      ? (selectedTicket.store?.name ? `${selectedTicket.store.name} (${getChatFirstName(msg.sender_name || adminUser?.name || 'Pengelola')})` : getChatFirstName(msg.sender_name || adminUser?.name || 'Pengelola'))
                                                      : (msg.sender_name || 'Catavor Official Support')}
                                                  </strong>
                                                  <span style={{ fontSize: '0.65rem', color: isUser ? 'rgba(255, 255, 255, 0.82)' : 'var(--text-muted)' }}>{msg.timestamp}</span>
                                                </div>
                                                {msg.message ? (
                                                  <p style={{ fontSize: '0.82rem', color: isUser ? '#ffffff' : 'var(--text-primary)', margin: 0, lineHeight: 1.45, whiteSpace: 'pre-wrap', wordBreak: 'break-word', overflowWrap: 'anywhere', wordWrap: 'break-word' }}>
                                                    {msg.message}
                                                  </p>
                                                ) : null}

                                                {/* ATTACHMENT IMAGES / SCREENSHOTS GALLERY */}
                                                {msg.attachments && msg.attachments.length > 0 && (
                                                  <div style={{
                                                    marginTop: msg.message ? '0.75rem' : '0.25rem',
                                                    paddingTop: msg.message ? '0.65rem' : '0',
                                                    borderTop: msg.message ? (isUser ? '1px dashed rgba(255,255,255,0.35)' : '1px dashed var(--border-light)') : 'none'
                                                  }}>
                                                    <div style={{ fontSize: '0.68rem', fontWeight: 700, color: isUser ? 'rgba(255,255,255,0.95)' : 'var(--text-secondary)', marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                                      <Paperclip size={12} color={isUser ? '#ffffff' : 'var(--primary)'} /> {msg.attachments.length} Lampiran File:
                                                    </div>
                                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(75px, 1fr))', gap: '0.4rem' }}>
                                                      {msg.attachments.map((att: any, idx: number) => {
                                                        const isPDF = att.file_type === 'application/pdf' || att.file_name?.toLowerCase().endsWith('.pdf') || att.file_url?.toLowerCase().endsWith('.pdf');
                                                        return (
                                                          <div
                                                            key={idx}
                                                            role="button"
                                                            tabIndex={0}
                                                            style={{
                                                              gridColumn: '1 / -1',
                                                              display: 'flex',
                                                              flexDirection: 'column',
                                                              gap: '0.55rem',
                                                              padding: '0.7rem 0.8rem',
                                                              borderRadius: '0.8rem',
                                                              backgroundColor: isUser ? 'rgba(255, 255, 255, 0.16)' : 'var(--bg-card-hover, rgba(0, 0, 0, 0.04))',
                                                              border: isUser ? '1px solid rgba(255, 255, 255, 0.3)' : '1px solid var(--border-light, rgba(0, 0, 0, 0.1))',
                                                              boxShadow: isUser ? 'none' : '0 2px 10px rgba(0, 0, 0, 0.04)',
                                                              color: isUser ? '#ffffff' : 'var(--text-primary)',
                                                              minWidth: '230px',
                                                              maxWidth: '100%',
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
                                                                gap: '0.6rem',
                                                                cursor: 'pointer',
                                                                width: '100%'
                                                              }}
                                                              title="Klik untuk pratinjau lampiran di aplikasi"
                                                            >
                                                              <div style={{
                                                                width: '36px',
                                                                height: '36px',
                                                                borderRadius: '0.5rem',
                                                                backgroundColor: isUser
                                                                  ? 'rgba(255, 255, 255, 0.95)'
                                                                  : (isPDF ? 'rgba(239, 68, 68, 0.12)' : 'rgba(14, 165, 233, 0.12)'),
                                                                border: isUser
                                                                  ? 'none'
                                                                  : `1px solid ${isPDF ? 'rgba(239, 68, 68, 0.28)' : 'rgba(14, 165, 233, 0.28)'}`,
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                flexShrink: 0,
                                                                boxShadow: isUser ? '0 2px 6px rgba(0,0,0,0.15)' : 'none'
                                                              }}>
                                                                {isPDF ? (
                                                                  <FileText size={19} color="#ef4444" />
                                                                ) : (
                                                                  <Image size={19} color="#0284c7" />
                                                                )}
                                                              </div>
                                                              <div style={{ minWidth: 0, flex: 1 }}>
                                                                <div style={{
                                                                  fontWeight: 700,
                                                                  overflow: 'hidden',
                                                                  textOverflow: 'ellipsis',
                                                                  whiteSpace: 'nowrap',
                                                                  fontSize: '0.8rem',
                                                                  color: isUser ? '#ffffff' : 'var(--text-primary)',
                                                                  lineHeight: 1.3
                                                                }}>
                                                                  {att.file_name || (isPDF ? 'Dokumen.pdf' : 'Lampiran_Gambar.jpg')}
                                                                </div>
                                                                <div style={{
                                                                  fontSize: '0.66rem',
                                                                  color: isUser ? 'rgba(255, 255, 255, 0.88)' : 'var(--text-secondary)',
                                                                  marginTop: '0.12rem',
                                                                  fontWeight: 500,
                                                                  whiteSpace: 'nowrap',
                                                                  overflow: 'hidden',
                                                                  textOverflow: 'ellipsis'
                                                                }}>
                                                                  {isPDF ? 'Dokumen PDF' : 'Lampiran Gambar'} {att.file_size ? `• ${(att.file_size / 1024).toFixed(0)} KB` : ''}
                                                                </div>
                                                              </div>
                                                            </div>

                                                            {/* Action Buttons Row */}
                                                            <div style={{
                                                              display: 'grid',
                                                              gridTemplateColumns: '1fr 1fr',
                                                              gap: '0.45rem',
                                                              paddingTop: '0.5rem',
                                                              borderTop: isUser ? '1px solid rgba(255, 255, 255, 0.22)' : '1px solid var(--border-light, rgba(0, 0, 0, 0.08))',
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
                                                                  padding: '0.4rem 0.5rem',
                                                                  borderRadius: '0.45rem',
                                                                  backgroundColor: isUser ? '#ffffff' : 'var(--primary, #0284c7)',
                                                                  color: isUser ? '#0f172a' : '#ffffff',
                                                                  border: 'none',
                                                                  fontSize: '0.72rem',
                                                                  fontWeight: 700,
                                                                  cursor: 'pointer',
                                                                  boxShadow: isUser ? '0 2px 6px rgba(0,0,0,0.18)' : '0 2px 8px var(--primary-glow, rgba(2, 132, 199, 0.35))'
                                                                }}
                                                                title="Lihat Pratinjau Dokumen / Gambar"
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
                                                                  padding: '0.4rem 0.5rem',
                                                                  borderRadius: '0.45rem',
                                                                  backgroundColor: isUser ? 'rgba(255, 255, 255, 0.22)' : 'var(--bg-card, rgba(0, 0, 0, 0.05))',
                                                                  color: isUser ? '#ffffff' : 'var(--text-primary)',
                                                                  border: isUser ? '1px solid rgba(255, 255, 255, 0.45)' : '1px solid var(--border-light)',
                                                                  fontSize: '0.72rem',
                                                                  fontWeight: 600,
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
                                          );
                                        })}
                                        <div ref={messagesEndRef} style={{ height: '4px' }} />
                                      </div>

                                      {/* Info Keputusan Banding atau Masa Sanggah 7 Hari & CSAT untuk status resolved/closed */}
                                      {(() => {
                                        const isSelAppeal = ['appeal', 'compliance'].includes(String(selectedTicket.category || '').toLowerCase()) || String(selectedTicket.subject || '').toLowerCase().includes('banding');
                                        const isSelRejected = selectedTicket.status === 'resolved' && isSelAppeal && selectedTicket.appeal_decision === 'rejected';
                                        const isSelApproved = selectedTicket.status === 'resolved' && isSelAppeal && selectedTicket.appeal_decision === 'approved';
                                        const isSelReadOnly = selectedTicket.status === 'closed' || (selectedTicket.status === 'resolved' && isSelAppeal);

                                        return (
                                          <>
                                      {(selectedTicket.status === 'resolved' || selectedTicket.status === 'closed') && (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: isSelReadOnly ? '0' : '130px' }}>
                                          {selectedTicket.status === 'resolved' && isSelAppeal ? (
                                            <div className="glass-panel" style={{ padding: '0.8rem 0.9rem', borderRadius: '0.85rem', textAlign: 'left', border: `1px solid ${isSelRejected ? 'rgba(225,29,72,0.38)' : 'rgba(16,185,129,0.35)'}`, background: isSelRejected ? 'rgba(225,29,72,0.08)' : 'rgba(16,185,129,0.06)', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                                              <span style={{ fontSize: '0.79rem', color: isSelRejected ? '#e11d48' : '#10b981', fontWeight: 800 }}>
                                                {isSelRejected
                                                  ? 'Keputusan Banding: Ditolak (Riwayat Read-Only)'
                                                  : isSelApproved
                                                    ? 'Keputusan Banding: Diterima — Katalog Dipulihkan (Read-Only)'
                                                    : 'Sesi Banding Telah Diputuskan (Read-Only)'}
                                              </span>
                                              {isSelRejected && selectedTicket.decision_official_reason && (
                                                <span style={{ fontSize: '0.74rem', color: 'var(--text-primary)', lineHeight: 1.45 }}>
                                                  Alasan Resmi: {selectedTicket.decision_official_reason}
                                                </span>
                                              )}
                                            </div>
                                          ) : selectedTicket.status === 'resolved' ? (
                                            <div className="glass-panel" style={{ padding: '0.7rem 0.85rem', borderRadius: '0.85rem', textAlign: 'center', border: '1px solid rgba(16,185,129,0.35)', background: 'rgba(16,185,129,0.06)' }}>
                                              <span style={{ fontSize: '0.76rem', color: '#10b981', fontWeight: 700 }}>
                                                Tiket ditandai Selesai (Masa Sanggah 7 Hari). Kirim balasan di bawah untuk membuka kembali tiket otomatis.
                                              </span>
                                            </div>
                                          ) : (
                                            <div className="glass-panel" style={{ padding: '0.75rem 0.85rem', borderRadius: '0.85rem', textAlign: 'center', border: '1px solid rgba(100,116,139,0.35)', background: 'rgba(100,116,139,0.06)' }}>
                                              <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 700 }}>
                                                Tiket ini telah ditutup permanen (Read-Only). Buat tiket baru jika ada pertanyaan lanjutan.
                                              </span>
                                            </div>
                                          )}

                                          {/* CSAT 1-Click Rating Widget */}
                                          {selectedTicket.rating ? (
                                            <div className="glass-panel" style={{
                                              padding: '0.85rem 1rem',
                                              borderRadius: '0.85rem',
                                              border: '1px solid rgba(245, 158, 11, 0.35)',
                                              background: 'rgba(245, 158, 11, 0.06)',
                                              display: 'flex',
                                              flexDirection: 'column',
                                              gap: '0.4rem'
                                            }}>
                                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                                <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                                  <Star size={15} fill="#f59e0b" color="#f59e0b" /> Ulasan Layanan:
                                                </span>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.15rem' }}>
                                                  {[1, 2, 3, 4, 5].map(star => (
                                                    <Star
                                                      key={star}
                                                      size={14}
                                                      fill={star <= (selectedTicket.rating || 0) ? '#f59e0b' : 'none'}
                                                      color={star <= (selectedTicket.rating || 0) ? '#f59e0b' : 'var(--text-muted)'}
                                                    />
                                                  ))}
                                                  <span style={{ fontSize: '0.8rem', fontWeight: 900, color: '#f59e0b', marginLeft: '0.3rem' }}>
                                                    {selectedTicket.rating}/5
                                                  </span>
                                                </div>
                                              </div>
                                              {selectedTicket.rating_comment && (
                                                <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)', fontStyle: 'italic', lineHeight: 1.4 }}>
                                                  "{selectedTicket.rating_comment}"
                                                </p>
                                              )}
                                            </div>
                                          ) : (
                                            <div className="glass-panel" style={{
                                              padding: '0.9rem 1rem',
                                              borderRadius: '0.85rem',
                                              border: '1px solid rgba(245, 158, 11, 0.35)',
                                              background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.08) 0%, rgba(245, 158, 11, 0.02) 100%)',
                                              display: 'flex',
                                              flexDirection: 'column',
                                              gap: '0.65rem'
                                            }}>
                                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                                                <h4 style={{ margin: 0, fontSize: '0.85rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                                  Beri Nilai Kepuasan Layanan:
                                                </h4>
                                                <p style={{ margin: 0, fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                                  Ketuk bintang untuk menilai kualitas respon tim Catavor
                                                </p>
                                              </div>

                                              {/* Star Buttons */}
                                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.45rem', padding: '0.25rem 0' }}>
                                                {[1, 2, 3, 4, 5].map(star => {
                                                  const isFilled = (csatHoverRating || csatRating) >= star;
                                                  return (
                                                    <button
                                                      key={star}
                                                      type="button"
                                                      onClick={() => setCsatRating(star)}
                                                      style={{
                                                        background: 'none',
                                                        border: 'none',
                                                        cursor: 'pointer',
                                                        minWidth: '44px',
                                                        minHeight: '44px',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        padding: '0.25rem',
                                                        transition: 'transform 0.1s ease',
                                                        transform: (csatHoverRating || csatRating) >= star ? 'scale(1.15)' : 'scale(1)'
                                                      }}
                                                    >
                                                      <Star
                                                        size={22}
                                                        fill={isFilled ? '#f59e0b' : 'none'}
                                                        color={isFilled ? '#f59e0b' : 'var(--text-muted)'}
                                                      />
                                                    </button>
                                                  );
                                                })}
                                                <span style={{ fontSize: '0.85rem', fontWeight: 900, color: '#f59e0b', marginLeft: '0.25rem' }}>
                                                  {csatRating}/5
                                                </span>
                                              </div>

                                              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                                <input
                                                  type="text"
                                                  value={csatComment}
                                                  onChange={(e) => setCsatComment(e.target.value)}
                                                  placeholder="Komentar singkat (opsional)..."
                                                  className="search-input mobile-field"
                                                  style={{ flex: 1, fontSize: '0.78rem', padding: '0.45rem 0.65rem' }}
                                                />
                                                <button
                                                  type="button"
                                                  disabled={isSubmittingCSAT}
                                                  onClick={() => handleSubmitCSAT(selectedTicket.id)}
                                                  style={{
                                                    minHeight: '44px',
                                                    padding: '0.5rem 0.95rem',
                                                    borderRadius: '0.55rem',
                                                    backgroundColor: '#f59e0b',
                                                    color: '#000000',
                                                    fontWeight: 800,
                                                    fontSize: '0.78rem',
                                                    border: 'none',
                                                    cursor: isSubmittingCSAT ? 'not-allowed' : 'pointer',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '0.3rem',
                                                    whiteSpace: 'nowrap'
                                                  }}
                                                >
                                                  {isSubmittingCSAT ? <Loader size={13} className="animate-spin" /> : <Star size={13} fill="#000000" />}
                                                  <span>Kirim</span>
                                                </button>
                                              </div>
                                            </div>
                                          )}
                                        </div>
                                      )}

                                      {/* Sticky Mobile App Reply Bar (read-only untuk closed atau banding yang sudah diputuskan) */}
                                      {!isSelReadOnly && (
                                        <div style={{
                                          position: 'fixed',
                                          bottom: 0,
                                          left: 0,
                                          right: 0,
                                          padding: '0.65rem 1rem',
                                          backgroundColor: 'var(--header-bg)',
                                          backdropFilter: 'blur(16px)',
                                          WebkitBackdropFilter: 'blur(16px)',
                                          borderTop: '1px solid var(--border-light)',
                                          zIndex: 200,
                                          display: 'flex',
                                          flexDirection: 'column',
                                          gap: '0.4rem',
                                          boxShadow: '0 -4px 20px rgba(0,0,0,0.3)'
                                        }}>
                                          {/* Attached Screenshots Preview Chips */}
                                          {ticketReplyAttachments.length > 0 && (
                                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', padding: '0.35rem', borderRadius: '0.5rem', backgroundColor: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-light)' }}>
                                              {ticketReplyAttachments.map((att: any, idx: any) => {
                                                const isPDF = att.file_type === 'application/pdf' || att.file_name?.toLowerCase().endsWith('.pdf') || att.file_url?.toLowerCase().endsWith('.pdf');
                                                return (
                                                  <div key={idx} style={{ position: 'relative', width: '46px', height: '46px', borderRadius: '0.4rem', overflow: 'hidden', border: '1px solid var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: isPDF ? 'rgba(239,68,68,0.1)' : 'transparent' }}>
                                                    {isPDF ? (
                                                      <FileText size={22} color="#ef4444" />
                                                    ) : (
                                                      <img src={supportAttachmentSrc(att)} alt="Thumbnail" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                                    )}
                                                    <button
                                                      type="button"
                                                      aria-label="Hapus lampiran"
                                                      onClick={() => setTicketReplyAttachments((prev: any) => prev.filter((_: any, i: any) => i !== idx))}
                                                      style={{
                                                        position: 'absolute',
                                                        top: '1px',
                                                        right: '1px',
                                                        width: '18px',
                                                        height: '18px',
                                                        borderRadius: '50%',
                                                        backgroundColor: 'rgba(185, 28, 28, 0.92)',
                                                        color: '#ffffff',
                                                        border: 'none',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        cursor: 'pointer',
                                                        padding: 0
                                                      }}
                                                    >
                                                      <X size={11} />
                                                    </button>
                                                  </div>
                                                );
                                              })}
                                              <div style={{ display: 'flex', alignItems: 'center', fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                                                {ticketReplyAttachments.length} File lampiran terlampir
                                              </div>
                                            </div>
                                          )}

                                          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.45rem' }}>
                                            <input
                                              type="file"
                                              id="mobile-ticket-reply-file"
                                              multiple
                                              accept="image/png, image/jpeg, image/webp, application/pdf, .pdf"
                                              style={{ display: 'none' }}
                                              onChange={(e) => handleUploadSupportAttachment(e.target.files, true)}
                                            />

                                            <button
                                              type="button"
                                              disabled={isUploadingAttachment || ticketReplyAttachments.length >= 5}
                                              onClick={() => document.getElementById('mobile-ticket-reply-file')?.click()}
                                              style={{
                                                width: '44px',
                                                height: '44px',
                                                borderRadius: '50%',
                                                border: '1px solid var(--border-light)',
                                                backgroundColor: 'rgba(255,255,255,0.06)',
                                                color: 'var(--text-primary)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                flexShrink: 0,
                                                cursor: 'pointer',
                                                padding: 0
                                              }}
                                            >
                                              {isUploadingAttachment ? <Loader size={16} className="animate-spin" /> : <Paperclip size={16} />}
                                            </button>

                                            <textarea
                                              id="mobile-reply-textarea"
                                              rows={1}
                                              className="form-input"
                                              placeholder="Ketik balasan pesan..."
                                              value={ticketReplyText}
                                              onChange={(e) => {
                                                setTicketReplyText(e.target.value);
                                                e.target.style.height = 'auto';
                                                e.target.style.height = `${Math.min(e.target.scrollHeight, 125)}px`;
                                              }}
                                              style={{
                                                flex: 1,
                                                borderRadius: '1.1rem',
                                                padding: '0.65rem 0.9rem',
                                                fontSize: '0.84rem',
                                                lineHeight: '1.4',
                                                minHeight: '40px',
                                                maxHeight: '125px',
                                                height: 'auto',
                                                resize: 'none',
                                                overflowY: 'auto',
                                                border: '1px solid var(--border-light)',
                                                backgroundColor: 'rgba(255, 255, 255, 0.03)',
                                                color: 'var(--text-primary)',
                                                boxSizing: 'border-box'
                                              }}
                                            />

                                            <button
                                              type="button"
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
                                                    const replyTextarea = document.getElementById('mobile-reply-textarea') as HTMLTextAreaElement | null;
                                                    if (replyTextarea) replyTextarea.style.height = 'auto';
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
                                                      setSelectedTicket((prev: any) => {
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
                                                width: '44px',
                                                height: '44px',
                                                borderRadius: '50%',
                                                padding: 0,
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                flexShrink: 0,
                                                marginBottom: '1px'
                                              }}
                                            >
                                              {isSubmittingReply ? <Loader size={16} className="animate-spin" /> : <Send size={16} />}
                                            </button>
                                          </div>
                                        </div>
                                      )}
                                          </>
                                        );
                                      })()}
                                    </div>
                                  ) : isCreatingTicket ? (
                                    /* VIEW B: CREATE TICKET FULL PAGE (HALAMAN BUKAN MODAL) */
                                    (() => {
                                      const isSuspendedAccount = settings.dormancy_status === 'suspended' || settings.is_suspended;
                                      const activeAppeal = isSuspendedAccount ? tickets.find((t: any) =>
                                        (t.category === 'catalog_help' || (t.subject || '').toLowerCase().includes('banding') || (t.subject || '').toLowerCase().includes('pembekuan') || (t.subject || '').toLowerCase().includes('suspend') || (t.category || '').toLowerCase() === 'compliance') &&
                                        t.status !== 'closed' && t.status !== 'resolved'
                                      ) : null;

                                      if (isSuspendedAccount && activeAppeal) {
                                        return (
                                          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '3.5rem 1rem', textAlign: 'center', gap: '0.75rem' }}>
                                            <div className="spinner" style={{ width: '28px', height: '28px' }} />
                                            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                                              Membuka obrolan banding kepatuhan...
                                            </div>
                                          </div>
                                        );
                                      }

                                      return (
                                        <div key="mobile-ticket-create" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', paddingBottom: '2rem' }}>
                                          {/* Minimalist Info Card (Icon, Title, Subtitle Only) */}
                                          <div className="glass-panel" style={{
                                            padding: '1rem 1.15rem',
                                            borderRadius: '0.9rem',
                                            border: '1px solid var(--border-light)',
                                            background: 'var(--card-bg-gradient)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '0.75rem'
                                          }}>
                                            <div style={{
                                              width: '38px',
                                              height: '38px',
                                              borderRadius: '0.65rem',
                                              backgroundColor: (settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'rgba(239, 68, 68, 0.15)' : 'var(--primary-glow)',
                                              display: 'flex',
                                              alignItems: 'center',
                                              justifyContent: 'center',
                                              color: (settings.dormancy_status === 'suspended' || settings.is_suspended) ? '#ef4444' : 'var(--primary)',
                                              border: '1px solid var(--border-light)',
                                              flexShrink: 0
                                            }}>
                                              {(settings.dormancy_status === 'suspended' || settings.is_suspended) ? (
                                                <Scale size={19} />
                                              ) : (
                                                <MessageSquare size={19} />
                                              )}
                                            </div>
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                              <h3 style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.15rem 0', letterSpacing: '-0.01em' }}>
                                                {(settings.dormancy_status === 'suspended' || settings.is_suspended)
                                                  ? 'Formulir Banding Kepatuhan'
                                                  : 'Formulir Bantuan & Kendala'}
                                              </h3>
                                              <p style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.35 }}>
                                                {(settings.dormancy_status === 'suspended' || settings.is_suspended)
                                                  ? 'Sampaikan klarifikasi atau permohonan pemulihan status operasional katalog Anda.'
                                                  : 'Sampaikan detail pertanyaan atau kendala seputar pengelolaan katalog Anda.'}
                                              </p>
                                            </div>
                                          </div>

                                          {/* Form Card */}
                                          <div className="glass-panel" style={{
                                            padding: '1.25rem',
                                            borderRadius: '1rem',
                                            border: '1px solid var(--border-light)',
                                            background: 'var(--card-bg-gradient)',
                                            boxShadow: '0 4px 20px rgba(0,0,0,0.2)'
                                          }}>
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
                                                    store_slug: getStoreSlug() || undefined,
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
                                                  try {
                                                    localStorage.removeItem(appealDraftStorageKey);
                                                  } catch { }
                                                  setSavedDraftKey(null);
                                                  const normalizedCreated = normalizeSupportTicket(data.data, adminUser?.name, { isViewed: true });
                                                  showToast(isSuspendedAccount ? 'Permohonan banding berhasil dikirim!' : 'Tiket berhasil dibuat!');
                                                  setIsCreatingTicket(false);
                                                  setNewTicketForm({ subject: '', category: 'technical', priority: 'medium', message: '' });
                                                  setTicketNewAttachments([]);
                                                  setTickets((prev: any[]) => [normalizedCreated, ...prev.filter((t: any) => t.id !== normalizedCreated.id)]);
                                                  fetchSupportTickets();
                                                  if (isSuspendedAccount) {
                                                    setSelectedTicket(normalizedCreated);
                                                    fetchTicketDetails(normalizedCreated.id);
                                                    const slug = storeSlug || getStoreSlug();
                                                    if (slug) window.history.pushState({}, '', `/${slug}/admin/appeal`);
                                                  } else {
                                                    setSelectedTicket(normalizedCreated);
                                                    fetchTicketDetails(normalizedCreated.id);
                                                  }
                                                } else {
                                                  showToast(data.message || 'Gagal membuat tiket bantuan.', 'error');
                                                }
                                              } catch {
                                                showToast('Koneksi terputus. Gagal mengirim tiket.', 'error');
                                              } finally {
                                                setIsSubmittingTicket(false);
                                              }
                                            }} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>

                                              <div className="form-group" style={{ marginBottom: 0 }} data-field-key="ticket_subject">
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
                                                  <label className="form-label" style={{ fontSize: '0.74rem', fontWeight: 700, letterSpacing: '0.02em', color: 'var(--text-secondary)', margin: 0 }}>
                                                    JUDUL KENDALA / SUBJEK *
                                                  </label>
                                                  {!(settings.dormancy_status === 'suspended' || settings.is_suspended) && (
                                                    <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                                                      {newTicketForm.subject.length}/80
                                                    </span>
                                                  )}
                                                </div>
                                                <input
                                                  type="text"
                                                  maxLength={120}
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
                                                      if (ticketFieldErrors.subject) setTicketFieldErrors((prev: any) => ({ ...prev, subject: undefined }));
                                                    }
                                                  }}
                                                  readOnly={settings.dormancy_status === 'suspended' || settings.is_suspended}
                                                  style={{
                                                    fontSize: '0.84rem',
                                                    height: '44px',
                                                    borderRadius: '0.65rem',
                                                    ...(settings.dormancy_status === 'suspended' || settings.is_suspended
                                                      ? {
                                                        backgroundColor: 'var(--bg-deep)',
                                                        cursor: 'not-allowed',
                                                        color: 'var(--text-primary)',
                                                        fontWeight: 700,
                                                        border: '1px solid var(--border-light)'
                                                      }
                                                      : catalogInvalidInputStyle(ticketFieldErrors.subject))
                                                  }}
                                                />
                                                <CatalogFieldError message={ticketFieldErrors.subject} />
                                                {!(settings.dormancy_status === 'suspended' || settings.is_suspended) && (
                                                  <div style={{ marginTop: '0.55rem' }}>
                                                    <HelpDeflectionSuggestions subject={newTicketForm.subject} formFactor="mobile" />
                                                  </div>
                                                )}
                                              </div>

                                              {/* MODAL DROPDOWN TRIGGER BUTTONS */}
                                              {(settings.dormancy_status === 'suspended' || settings.is_suspended) ? (
                                                <div style={{
                                                  display: 'flex',
                                                  flexDirection: 'column',
                                                  gap: '0.55rem',
                                                  padding: '0.8rem 1rem',
                                                  borderRadius: '0.75rem',
                                                  backgroundColor: 'rgba(225, 29, 72, 0.06)',
                                                  border: '1px solid rgba(225, 29, 72, 0.2)'
                                                }}>
                                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                    <ShieldAlert size={17} style={{ color: '#e11d48', flexShrink: 0 }} />
                                                    <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                                                      Kategori:
                                                    </span>
                                                    <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#e11d48' }}>
                                                      Banding Kepatuhan & Akun
                                                    </span>
                                                  </div>
                                                  <div style={{ height: '1px', backgroundColor: 'rgba(225, 29, 72, 0.15)', width: '100%' }} />
                                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                                                    <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                                                      Tingkat Urgensi:
                                                    </span>
                                                    <span style={{
                                                      fontSize: '0.74rem',
                                                      fontWeight: 800,
                                                      padding: '0.2rem 0.65rem',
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
                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.75rem', alignItems: 'end' }}>
                                                  {/* Kategori Modal Dropdown */}
                                                  <div className="form-group" style={{ marginBottom: 0, minWidth: 0, width: '100%' }}>
                                                    <label className="form-label" style={{ fontSize: '0.74rem', fontWeight: 700, letterSpacing: '0.02em', color: 'var(--text-secondary)', marginBottom: '0.45rem', lineHeight: 1.25, display: 'block' }}>
                                                      KATEGORI *
                                                    </label>
                                                    <button
                                                      type="button"
                                                      onClick={() => {
                                                        setCrudDropdownPicker({
                                                          title: 'Pilih Kategori Kendala',
                                                          icon: HelpCircle,
                                                          options: TICKET_CATEGORIES.map((c: any) => ({
                                                            value: c.value,
                                                            label: c.label,
                                                            desc: c.desc,
                                                            badge: c.badge
                                                          })),
                                                          selectedValue: newTicketForm.category,
                                                          onSelect: (val: any) => setNewTicketForm((prev: any) => ({ ...prev, category: val }))
                                                        });
                                                      }}
                                                      className="form-input"
                                                      style={{
                                                        width: '100%',
                                                        minWidth: 0,
                                                        maxWidth: '100%',
                                                        boxSizing: 'border-box',
                                                        minHeight: '44px',
                                                        padding: '0.5rem 0.75rem',
                                                        fontSize: '0.82rem',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'space-between',
                                                        gap: '0.35rem',
                                                        cursor: 'pointer',
                                                        textAlign: 'left',
                                                        color: 'var(--text-primary)',
                                                        backgroundColor: 'var(--bg-deep)',
                                                        border: '1px solid var(--border-light)',
                                                        borderRadius: '0.65rem'
                                                      }}
                                                    >
                                                      <span style={{ flex: 1, minWidth: 0, whiteSpace: 'normal', lineHeight: 1.28, overflowWrap: 'break-word', fontWeight: 600 }}>
                                                        {getTicketCategoryLabel(newTicketForm.category)}
                                                      </span>
                                                      <ChevronDown size={16} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                                                    </button>
                                                  </div>

                                                  {/* Tingkat Urgensi Modal Dropdown */}
                                                  <div className="form-group" style={{ marginBottom: 0, minWidth: 0, width: '100%' }}>
                                                    <label className="form-label" style={{ fontSize: '0.74rem', fontWeight: 700, letterSpacing: '0.02em', color: 'var(--text-secondary)', marginBottom: '0.45rem', lineHeight: 1.25, display: 'block' }}>
                                                      TINGKAT URGENSI *
                                                    </label>
                                                    <button
                                                      type="button"
                                                      onClick={() => {
                                                        setCrudDropdownPicker({
                                                          title: 'Pilih Tingkat Urgensi',
                                                          icon: AlertCircle,
                                                          options: TICKET_PRIORITIES.map((p: any) => ({
                                                            value: p.value,
                                                            label: p.label,
                                                            desc: p.desc,
                                                            badge: p.value.toUpperCase()
                                                          })),
                                                          selectedValue: newTicketForm.priority,
                                                          onSelect: (val: any) => setNewTicketForm((prev: any) => ({ ...prev, priority: val }))
                                                        });
                                                      }}
                                                      className="form-input"
                                                      style={{
                                                        width: '100%',
                                                        minWidth: 0,
                                                        maxWidth: '100%',
                                                        boxSizing: 'border-box',
                                                        minHeight: '44px',
                                                        padding: '0.5rem 0.75rem',
                                                        fontSize: '0.82rem',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'space-between',
                                                        gap: '0.35rem',
                                                        cursor: 'pointer',
                                                        textAlign: 'left',
                                                        color: 'var(--text-primary)',
                                                        backgroundColor: 'var(--bg-deep)',
                                                        border: '1px solid var(--border-light)',
                                                        borderRadius: '0.65rem'
                                                      }}
                                                    >
                                                      <span style={{ flex: 1, minWidth: 0, whiteSpace: 'normal', lineHeight: 1.28, overflowWrap: 'break-word', fontWeight: 600 }}>
                                                        {getTicketPriorityLabel(newTicketForm.priority)}
                                                      </span>
                                                      <ChevronDown size={16} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                                                    </button>
                                                  </div>
                                                </div>
                                              )}

                                              <div className="form-group" style={{ marginBottom: 0 }} data-field-key="ticket_message">
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.45rem' }}>
                                                  <label className="form-label" style={{ fontSize: '0.74rem', fontWeight: 700, letterSpacing: '0.02em', color: 'var(--text-secondary)', margin: 0 }}>
                                                    DETAIL PESAN &amp; PERTANYAAN *
                                                  </label>
                                                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                                                    {isAppealFormContext && appealDraftSavedLocal && (
                                                      <span style={{ fontSize: '0.66rem', fontWeight: 700, color: '#059669', backgroundColor: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.28)', padding: '0.1rem 0.45rem', borderRadius: '999px' }}>
                                                        Draf tersimpan lokal
                                                      </span>
                                                    )}
                                                    <span style={{ fontSize: '0.68rem', fontWeight: 600, color: (newTicketForm.message?.length || 0) > 1900 ? '#d97706' : 'var(--text-secondary)' }}>
                                                      {newTicketForm.message?.length || 0} / 2000 karakter
                                                    </span>
                                                  </div>
                                                </div>
                                                <textarea
                                                  rows={isAppealFormContext ? 6 : 4}
                                                  maxLength={2000}
                                                  className="form-input"
                                                  placeholder={isAppealFormContext ? "Tuliskan rincian klarifikasi atau kronologi banding Anda..." : "Jelaskan detail kendala Anda selengkap mungkin..."}
                                                  value={newTicketForm.message}
                                                  onChange={(e) => {
                                                    setNewTicketForm({ ...newTicketForm, message: e.target.value });
                                                    saveAppealDraft(e.target.value);
                                                    if (ticketFieldErrors.message) setTicketFieldErrors((prev: any) => ({ ...prev, message: undefined }));
                                                  }}
                                                  style={{ fontSize: '0.84rem', resize: 'vertical', minHeight: isAppealFormContext ? '140px' : '100px', borderRadius: '0.65rem', padding: '0.75rem 0.85rem', ...catalogInvalidInputStyle(ticketFieldErrors.message) }}
                                                />
                                                <CatalogFieldError message={ticketFieldErrors.message} />
                                                {(settings.dormancy_status === 'suspended' || settings.is_suspended) && (
                                                  <p style={{ margin: '0.4rem 0 0 0', fontSize: '0.72rem', color: 'var(--text-muted)', lineHeight: 1.4, display: 'flex', alignItems: 'flex-start', gap: '0.35rem' }}>
                                                    <Info size={14} style={{ flexShrink: 0, marginTop: '2px', color: 'var(--primary)' }} />
                                                    <em>Anda dapat menyesuaikan atau menambahkan poin klarifikasi, kronologi, atau izin usaha pada draf di atas untuk mempercepat verifikasi.</em>
                                                  </p>
                                                )}
                                              </div>

                                              {/* MOBILE SCREENSHOT ATTACHMENTS SECTION - SPACIOUS & MODERN */}
                                              <div style={{
                                                backgroundColor: 'var(--bg-deep)',
                                                padding: '1.1rem',
                                                borderRadius: '0.9rem',
                                                border: '1px solid var(--border-light)',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: '0.85rem'
                                              }}>
                                                {/* Header row: Title on left, counter badge on right */}
                                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                                                  <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '0.01em' }}>
                                                    {(settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'Berkas & Bukti Pendukung (Opsional)' : 'Lampiran Berkas (Opsional)'}
                                                  </span>
                                                  <span style={{
                                                    fontSize: '0.68rem',
                                                    fontWeight: 600,
                                                    padding: '0.18rem 0.55rem',
                                                    borderRadius: '999px',
                                                    backgroundColor: ticketNewAttachments.length > 0 ? 'var(--primary-glow)' : 'rgba(255,255,255,0.06)',
                                                    color: ticketNewAttachments.length > 0 ? 'var(--primary)' : 'var(--text-secondary)',
                                                    border: '1px solid var(--border-light)',
                                                    whiteSpace: 'nowrap',
                                                    flexShrink: 0
                                                  }}>
                                                    {ticketNewAttachments.length}/5 berkas
                                                  </span>
                                                </div>

                                                {/* Subtitle description */}
                                                <p style={{ margin: 0, fontSize: '0.73rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                                                  {(settings.dormancy_status === 'suspended' || settings.is_suspended)
                                                    ? 'Unggah dokumen pendukung (Surat Izin Usaha, Foto Fisik Toko/Stok, atau Bukti Klarifikasi) untuk memperkuat banding.'
                                                    : 'Unggah tangkapan layar atau dokumen PDF untuk mempermudah investigasi kendala.'}
                                                </p>

                                                <input
                                                  type="file"
                                                  id="mobile-ticket-new-file"
                                                  multiple
                                                  accept="image/png, image/jpeg, image/webp, application/pdf, .pdf"
                                                  style={{ display: 'none' }}
                                                  onChange={(e) => handleUploadSupportAttachment(e.target.files, false)}
                                                />

                                                {/* Attachment List / Upload Trigger */}
                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', alignItems: 'center' }}>
                                                  {ticketNewAttachments.map((att: any, idx: any) => {
                                                    const isPDF = att.file_type === 'application/pdf' || att.file_name?.toLowerCase().endsWith('.pdf') || att.file_url?.toLowerCase().endsWith('.pdf');
                                                    return (
                                                      <div
                                                        key={idx}
                                                        style={{
                                                          position: 'relative',
                                                          width: '72px',
                                                          height: '72px',
                                                          borderRadius: '0.65rem',
                                                          overflow: 'hidden',
                                                          border: '1px solid var(--border-light)',
                                                          boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                                                          flexShrink: 0,
                                                          display: 'flex',
                                                          alignItems: 'center',
                                                          justifyContent: 'center',
                                                          backgroundColor: isPDF ? 'rgba(239,68,68,0.1)' : 'transparent'
                                                        }}
                                                      >
                                                        {isPDF ? (
                                                          <FileText size={28} color="#ef4444" />
                                                        ) : (
                                                          <img src={supportAttachmentSrc(att)} alt="Screenshot" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                                        )}
                                                        <button
                                                          type="button"
                                                          aria-label="Hapus lampiran"
                                                          onClick={() => setTicketNewAttachments((prev: any) => prev.filter((_: any, i: any) => i !== idx))}
                                                          style={{
                                                            position: 'absolute',
                                                            top: '3px',
                                                            right: '3px',
                                                            width: '20px',
                                                            height: '20px',
                                                            borderRadius: '50%',
                                                            backgroundColor: 'rgba(185, 28, 28, 0.95)',
                                                            color: '#ffffff',
                                                            border: 'none',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            cursor: 'pointer',
                                                            padding: 0
                                                          }}
                                                        >
                                                          <X size={12} />
                                                        </button>
                                                      </div>
                                                    );
                                                  })}

                                                  {/* Upload Button */}
                                                  {ticketNewAttachments.length < 5 && (
                                                    <button
                                                      type="button"
                                                      disabled={isUploadingAttachment}
                                                      onClick={() => document.getElementById('mobile-ticket-new-file')?.click()}
                                                      style={{
                                                        width: ticketNewAttachments.length === 0 ? '100%' : '72px',
                                                        height: ticketNewAttachments.length === 0 ? '46px' : '72px',
                                                        borderRadius: '0.65rem',
                                                        border: '1.5px dashed var(--border-light)',
                                                        backgroundColor: 'rgba(255,255,255,0.02)',
                                                        display: 'flex',
                                                        flexDirection: ticketNewAttachments.length === 0 ? 'row' : 'column',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        gap: '0.45rem',
                                                        cursor: isUploadingAttachment ? 'not-allowed' : 'pointer',
                                                        color: 'var(--text-secondary)',
                                                        padding: ticketNewAttachments.length === 0 ? '0 1rem' : '0',
                                                        fontSize: '0.78rem',
                                                        fontWeight: 600
                                                      }}
                                                    >
                                                      {isUploadingAttachment ? (
                                                        <>
                                                          <Loader size={15} className="animate-spin" style={{ color: 'var(--primary)' }} />
                                                          {ticketNewAttachments.length === 0 && <span>Mengunggah...</span>}
                                                        </>
                                                      ) : (
                                                        <>
                                                          <Upload size={15} style={{ color: 'var(--primary)' }} />
                                                          <span>{ticketNewAttachments.length === 0 ? '+ Tambah Foto / Tangkapan Layar' : '+ Foto'}</span>
                                                        </>
                                                      )}
                                                    </button>
                                                  )}
                                                </div>
                                              </div>

                                              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                                                <button
                                                  type="button"
                                                  className="btn-secondary"
                                                  onClick={() => {
                                                    setIsCreatingTicket(false);
                                                    setTicketNewAttachments([]);
                                                    if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
                                                      setAdminSubTab('menu');
                                                      const slug = storeSlug || getStoreSlug() || resolveActiveStoreSlug();
                                                      if (slug) window.history.pushState({}, '', `/${slug}/admin`);
                                                    }
                                                  }}
                                                  style={{ flex: 1, height: '44px', borderRadius: '0.65rem', fontSize: '0.84rem', fontWeight: 700 }}
                                                >
                                                  Batal
                                                </button>
                                                <button
                                                  type="submit"
                                                  className="btn-primary"
                                                  disabled={isSubmittingTicket}
                                                  style={{ flex: 1, height: '44px', borderRadius: '0.65rem', fontSize: '0.84rem', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.45rem' }}
                                                >
                                                  {isSubmittingTicket ? <Loader size={16} className="animate-spin" /> : <Send size={16} />}
                                                  <span>Kirim Tiket</span>
                                                </button>
                                              </div>
                                            </form>
                                          </div>
                                        </div>
                                      );
                                    })()
                                  ) : isSuspendedAccountState ? (
                                    /* VIEW C-SUSPENDED: APPEAL CHAT LOADING / EMPTY STATE (NEVER SHOW GENERAL TICKET LIST) */
                                    <div className="glass-panel" style={{ padding: '2.5rem 1.25rem', textAlign: 'center', borderRadius: '1rem', border: '1px solid var(--border-light)' }}>
                                      {loadingTickets ? (
                                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.65rem' }}>
                                          <Loader size={26} className="animate-spin" style={{ color: 'var(--primary)' }} />
                                          <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Menghubungkan ke ruang obrolan kepatuhan...</span>
                                        </div>
                                      ) : (
                                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem' }}>
                                          <ShieldAlert size={36} color="#ef4444" />
                                          <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                            Belum Ada Tiket Banding Terbuka
                                          </h4>
                                          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)', maxWidth: '280px', lineHeight: 1.45 }}>
                                            Ajukan sanggahan resmi agar tim kepatuhan Catavor dapat meninjau pemulihan katalog Anda.
                                          </p>
                                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setNewTicketForm({
                                                  subject: `Banding Kepatuhan: Peninjauan Pembekuan Profil Katalog (${settings.store_title || 'Profil Katalog'})`,
                                                  category: 'compliance',
                                                  priority: 'high',
                                                  message: `Halo Tim Kepatuhan & Bantuan Platform Catavor,\n\nSaya selaku pengelola profil katalog mengajukan permohonan peninjauan kembali atas penangguhan/pembekuan pada profil katalog kami:\n- Nama Profil Katalog: ${settings.store_title || '-'}\n- Status Terdeteksi: ${settings.dormancy_status || 'suspended'}\n\nKami siap memberikan bukti kepatuhan atau melakukan perbaikan katalog yang diperlukan sesuai panduan komunitas platform.\n\nTerima kasih atas perhatian dan dukungannya.`
                                                });
                                                setIsCreatingTicket(true);
                                              }}
                                              className="btn-primary"
                                              style={{ padding: '0.6rem 1.25rem', borderRadius: '0.65rem', fontSize: '0.82rem', fontWeight: 700 }}
                                            >
                                              Ajukan Banding Sekarang
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => setShowOfficialContactSheet(true)}
                                              style={{
                                                padding: '0.6rem 1rem',
                                                borderRadius: '0.65rem',
                                                fontSize: '0.82rem',
                                                fontWeight: 700,
                                                backgroundColor: 'var(--bg-deep)',
                                                border: '1px solid var(--border-light)',
                                                color: 'var(--text-primary)',
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '0.35rem',
                                                cursor: 'pointer'
                                              }}
                                            >
                                              <Headphones size={14} color="var(--primary)" />
                                              <span>Kontak Resmi</span>
                                            </button>
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    /* VIEW C: TICKET LIST & HERO STATS */
                                    <div key="mobile-ticket-list" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                      {/* Hero Header Card */}
                                      <div className="glass-panel" style={{
                                        padding: '1.15rem',
                                        borderRadius: '1rem',
                                        border: '1px solid var(--primary-glow)',
                                        background: 'var(--card-bg-gradient)',
                                        boxShadow: '0 8px 25px rgba(0, 0, 0, 0.3)'
                                      }}>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                            <div style={{
                                              width: '38px',
                                              height: '38px',
                                              borderRadius: '0.65rem',
                                              backgroundColor: 'var(--primary-glow)',
                                              display: 'flex',
                                              alignItems: 'center',
                                              justifyContent: 'center',
                                              color: 'var(--primary)',
                                              border: '1px solid var(--border-light)',
                                              flexShrink: 0
                                            }}>
                                              <HelpCircle size={22} />
                                            </div>
                                            <div>
                                              <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>Pusat Tiket Support</h3>
                                              <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Layanan Bantuan Interaktif Catavor</span>
                                            </div>
                                          </div>

                                          {/* Official Contact Button (Mobile) */}
                                          <button
                                            type="button"
                                            onClick={() => setShowOfficialContactSheet(true)}
                                            style={{
                                              minHeight: '44px',
                                              padding: '0.45rem 0.9rem',
                                              borderRadius: '0.6rem',
                                              backgroundColor: 'var(--bg-deep)',
                                              color: 'var(--text-primary)',
                                              border: '1px solid var(--border-light)',
                                              fontSize: '0.76rem',
                                              fontWeight: 700,
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              gap: '0.4rem',
                                              cursor: 'pointer',
                                              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
                                              transition: 'all 0.15s ease'
                                            }}
                                          >
                                            <Headphones size={14} color="var(--primary)" />
                                            <span>Kontak Resmi</span>
                                          </button>
                                        </div>

                                        {/* Search & Filter Bar - Stacked for spacious mobile UX */}
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.85rem' }}>
                                          <div style={{ position: 'relative', width: '100%' }}>
                                            <input
                                              type="text"
                                              aria-label="Cari ID atau judul tiket bantuan"
                                              className="form-input"
                                              placeholder="Cari ID atau judul tiket..."
                                              value={ticketSearch}
                                              onChange={(e) => setTicketSearch(e.target.value)}
                                              style={{ paddingLeft: '2.25rem', minHeight: '44px', fontSize: '0.84rem', borderRadius: '0.6rem', width: '100%', boxSizing: 'border-box' }}
                                            />
                                            <Search size={14} style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                                          </div>


                                          <div style={{ display: 'flex', width: '100%', background: 'rgba(0,0,0,0.3)', padding: '0.25rem', borderRadius: '0.6rem', border: '1px solid var(--border-light)', boxSizing: 'border-box' }}>
                                            {(() => {
                                              const allCount = ticketMetrics.total > 0 ? ticketMetrics.total : tickets.length;
                                              const actCount = ticketMetrics.total > 0 ? ticketMetrics.active : tickets.filter((t: any) => t.status === 'open' || t.status === 'in_progress' || t.status === 'waiting_agent' || t.status === 'waiting_user').length;
                                              const resCount = ticketMetrics.total > 0 ? ticketMetrics.resolved : tickets.filter((t: any) => t.status === 'resolved' || t.status === 'closed').length;
                                              return (
                                                <>
                                                  <button
                                                    type="button"
                                                    onClick={() => setTicketFilter('all')}
                                                    style={{
                                                      flex: 1,
                                                      minHeight: '44px',
                                                      padding: '0.38rem 0.5rem',
                                                      borderRadius: '0.45rem',
                                                      border: 'none',
                                                      fontSize: '0.74rem',
                                                      fontWeight: 700,
                                                      backgroundColor: ticketFilter === 'all' ? 'var(--primary)' : 'transparent',
                                                      color: ticketFilter === 'all' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                                      cursor: 'pointer',
                                                      transition: 'all 0.2s ease',
                                                      textAlign: 'center'
                                                    }}
                                                  >
                                                    Semua ({allCount})
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={() => setTicketFilter('active')}
                                                    style={{
                                                      flex: 1,
                                                      minHeight: '44px',
                                                      padding: '0.38rem 0.5rem',
                                                      borderRadius: '0.45rem',
                                                      border: 'none',
                                                      fontSize: '0.74rem',
                                                      fontWeight: 700,
                                                      backgroundColor: ticketFilter === 'active' ? 'var(--primary)' : 'transparent',
                                                      color: ticketFilter === 'active' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                                      cursor: 'pointer',
                                                      transition: 'all 0.2s ease',
                                                      textAlign: 'center'
                                                    }}
                                                  >
                                                    Aktif ({actCount})
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={() => setTicketFilter('resolved')}
                                                    style={{
                                                      flex: 1,
                                                      minHeight: '44px',
                                                      padding: '0.38rem 0.5rem',
                                                      borderRadius: '0.45rem',
                                                      border: 'none',
                                                      fontSize: '0.74rem',
                                                      fontWeight: 700,
                                                      backgroundColor: ticketFilter === 'resolved' ? 'var(--primary)' : 'transparent',
                                                      color: ticketFilter === 'resolved' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                                      cursor: 'pointer',
                                                      transition: 'all 0.2s ease',
                                                      textAlign: 'center'
                                                    }}
                                                  >
                                                    Selesai ({resCount})
                                                  </button>
                                                </>
                                              );
                                            })()}
                                          </div>
                                        </div>
                                      </div>

                                      <SharedHelpKnowledgeBase
                                        formFactor="mobile"
                                        onOpenCreateTicket={(prefill) => {
                                          if (prefill) {
                                            setNewTicketForm((prev: any) => ({
                                              ...prev,
                                              subject: prev.subject || `Tanya seputar: ${prefill}`,
                                            }));
                                          }
                                          supportCreateIdemRef.current = generateSupportIdempotencyKey('tk');
                                          setTicketNewAttachments([]);
                                          setIsCreatingTicket(true);
                                        }}
                                      />

                                      {/* Ticket Cards List */}
                                      {filteredTickets.length === 0 ? (
                                        <div className="glass-panel" style={{ padding: '2.5rem 1.5rem', textAlign: 'center', borderRadius: '1rem', border: '1px solid var(--border-light)' }}>
                                          <MessageSquare size={36} style={{ color: 'var(--text-muted)', marginBottom: '0.65rem' }} />
                                          {tickets.length === 0 && !ticketSearch.trim() && ticketFilter === 'all' ? (
                                            <>
                                              <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.25rem 0' }}>Belum Ada Tiket</h4>
                                              <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0 0 1rem 0' }}>Punya kendala teknis atau pertanyaan? Buat tiket support Anda untuk terhubung langsung dengan tim kami.</p>
                                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                                <button
                                                  type="button"
                                                  className="btn-primary"
                                                  onClick={() => {
                                                    setTicketNewAttachments([]);
                                                    setIsCreatingTicket(true);
                                                  }}
                                                  style={{ minHeight: '44px', padding: '0.45rem 1rem', fontSize: '0.75rem', borderRadius: '0.55rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                                                >
                                                  <Plus size={14} />
                                                  <span>Buat Tiket Baru</span>
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => setShowOfficialContactSheet(true)}
                                                  style={{
                                                    minHeight: '44px',
                                                    padding: '0.45rem 0.95rem',
                                                    borderRadius: '0.55rem',
                                                    backgroundColor: 'var(--bg-deep)',
                                                    border: '1px solid var(--border-light)',
                                                    color: 'var(--text-primary)',
                                                    fontSize: '0.75rem',
                                                    fontWeight: 700,
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '0.35rem',
                                                    cursor: 'pointer'
                                                  }}
                                                >
                                                  <Headphones size={13} color="var(--primary)" />
                                                  <span>Kontak Resmi</span>
                                                </button>
                                              </div>
                                            </>
                                          ) : (
                                            <>
                                              <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.25rem 0' }}>Tidak Ada Tiket</h4>
                                              <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0 0 1rem 0' }}>Belum ada tiket support yang sesuai dengan filter atau pencarian Anda.</p>
                                              <button
                                                type="button"
                                                className="btn-secondary"
                                                onClick={() => {
                                                  setTicketSearch('');
                                                  setTicketFilter('all');
                                                }}
                                                style={{ minHeight: '44px', padding: '0.45rem 1rem', fontSize: '0.75rem', borderRadius: '0.55rem' }}
                                              >
                                                Reset Filter
                                              </button>
                                            </>
                                          )}
                                        </div>
                                      ) : (
                                        <>
                                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                            {filteredTickets.map((ticket: any) => {
                                              const isResolved = ticket.status === 'resolved' || ticket.status === 'closed';
                                              const isInProgress = ticket.status === 'in_progress' || ticket.status === 'waiting_agent';
                                              const msgs = Array.isArray(ticket.messages) ? ticket.messages : [];
                                              const lastMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;
                                              const isUnread = Boolean(!readTicketIds?.has(String(ticket.id)) && (ticket.has_unread || (ticket.unread_count && ticket.unread_count > 0)));

                                              return (
                                                <div
                                                  key={ticket.id}
                                                  className="glass-panel"
                                                  onClick={() => {
                                                    // Hapus efek belum dibaca secara instan di UI lokal & referensi read
                                                    markTicketIdRead(ticket.id);
                                                    setTickets((prev: any) => prev.map((t: any) => (t.id === ticket.id || String(t.id) === String(ticket.id)) ? { ...t, unread_count: 0, has_unread: false, status: t.status === 'waiting_user' ? 'in_progress' : t.status } : t));
                                                    try {
                                                      sessionStorage.setItem('catavor_merchant_active_ticket_id', String(ticket.id));
                                                      sessionStorage.setItem('catavor_merchant_active_ticket_data', JSON.stringify(ticket));
                                                    } catch { }
                                                    setSelectedTicket(ticket);
                                                    fetchTicketDetails(ticket.id);
                                                    const slug = getStoreSlug();
                                                    if (slug) {
                                                      window.history.pushState({}, '', `/${slug}/admin/help?ticket=${ticket.id}`);
                                                    }
                                                  }}
                                                  style={{
                                                    padding: '1.05rem',
                                                    borderRadius: '0.9rem',
                                                    border: isUnread ? '1.5px solid #0284c7' : '1px solid var(--border-light)',
                                                    background: isUnread
                                                      ? 'linear-gradient(135deg, rgba(2, 132, 199, 0.12) 0%, var(--card-bg-gradient) 100%)'
                                                      : 'var(--card-bg-gradient)',
                                                    cursor: 'pointer',
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    gap: '0.6rem',
                                                    transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease',
                                                    WebkitTapHighlightColor: 'transparent',
                                                    boxShadow: isUnread ? '0 4px 20px rgba(2, 132, 199, 0.25)' : 'none',
                                                    position: 'relative',
                                                    overflow: 'hidden'
                                                  }}
                                                >
                                                  {isUnread && (
                                                    <div style={{
                                                      position: 'absolute',
                                                      top: 0,
                                                      left: 0,
                                                      width: '4px',
                                                      height: '100%',
                                                      backgroundColor: '#0284c7',
                                                      boxShadow: '0 0 10px #0284c7'
                                                    }} />
                                                  )}

                                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                                                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', backgroundColor: isUnread ? 'rgba(2, 132, 199, 0.14)' : 'var(--primary-soft)', padding: '0.15rem 0.5rem', borderRadius: '0.4rem', border: `1px solid ${isUnread ? 'rgba(2, 132, 199, 0.35)' : 'var(--border-light)'}`, maxWidth: '100%' }}>
                                                        <span style={{ fontSize: '0.72rem', fontWeight: 800, color: isUnread ? 'var(--status-info-text, #0369a1)' : 'var(--primary)', fontFamily: 'monospace', wordBreak: 'break-all' }}>
                                                          {ticket.ticket_number || `TCK-#${ticket.id}`}
                                                        </span>
                                                      </div>

                                                      {/* Efek visual Belum Dibaca / Balasan Baru CS */}
                                                      {isUnread && (
                                                        <span style={{
                                                          display: 'inline-flex',
                                                          alignItems: 'center',
                                                          gap: '0.3rem',
                                                          padding: '0.15rem 0.55rem',
                                                          borderRadius: '999px',
                                                          backgroundColor: '#0369a1',
                                                          color: '#ffffff',
                                                          fontSize: '0.64rem',
                                                          fontWeight: 800,
                                                          letterSpacing: '0.02em',
                                                          boxShadow: '0 0 10px rgba(3, 105, 161, 0.45)',
                                                          animation: 'pulse 1.8s infinite'
                                                        }}>
                                                          <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#ffffff' }} />
                                                          Balasan Baru CS
                                                          {ticket.unread_count && ticket.unread_count > 1 ? ` (${ticket.unread_count})` : ''}
                                                        </span>
                                                      )}
                                                    </div>

                                                    {(() => {
                                                      const isRejectedAppealCard = isResolved && ticket.appeal_decision === 'rejected';
                                                      return (
                                                        <span style={{
                                                          fontSize: '0.65rem',
                                                          fontWeight: 800,
                                                          padding: '0.18rem 0.55rem',
                                                          borderRadius: '999px',
                                                          whiteSpace: 'nowrap',
                                                          flexShrink: 0,
                                                          backgroundColor: isRejectedAppealCard ? 'rgba(225, 29, 72, 0.14)' : (isResolved ? 'rgba(16, 185, 129, 0.14)' : (isUnread ? 'rgba(2, 132, 199, 0.14)' : isInProgress ? 'rgba(245, 158, 11, 0.14)' : 'var(--primary-soft)')),
                                                          color: isRejectedAppealCard ? '#be123c' : (isResolved ? 'var(--status-success-text, #047857)' : (isUnread ? 'var(--status-info-text, #0369a1)' : isInProgress ? 'var(--status-warning-text, #b45309)' : 'var(--primary)')),
                                                          border: `1px solid ${isRejectedAppealCard ? 'rgba(225, 29, 72, 0.34)' : (isResolved ? 'rgba(16, 185, 129, 0.3)' : (isUnread ? 'rgba(2, 132, 199, 0.4)' : isInProgress ? 'rgba(245, 158, 11, 0.3)' : 'rgba(59, 130, 246, 0.3)'))}`,
                                                          display: 'inline-flex',
                                                          alignItems: 'center',
                                                          gap: '0.25rem'
                                                        }}>
                                                          {isRejectedAppealCard ? null : isResolved ? <Check size={10} /> : <span style={{ width: '6px', height: '6px', borderRadius: '999px', backgroundColor: 'currentColor' }} />}
                                                          <span>{isRejectedAppealCard ? 'Ditolak' : (isResolved ? 'Selesai' : (isUnread ? 'Perlu Dibaca' : isInProgress ? 'Proses' : 'Open'))}</span>
                                                        </span>
                                                      );
                                                    })()}
                                                  </div>

                                                  <h4 style={{ fontSize: '0.92rem', fontWeight: isUnread ? 900 : 700, color: 'var(--text-primary)', margin: 0, lineHeight: 1.35, wordBreak: 'break-word' }}>
                                                    {ticket.subject}
                                                  </h4>

                                                  {lastMsg && (
                                                    <p style={{ fontSize: '0.76rem', color: isUnread ? 'var(--text-primary)' : 'var(--text-secondary)', fontWeight: isUnread ? 700 : 400, margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                      <strong style={{ color: lastMsg.sender === 'user' ? 'var(--primary)' : lastMsg.sender === 'system' ? '#0284c7' : 'var(--status-info-text, #0369a1)' }}>
                                                        {lastMsg.sender === 'user'
                                                          ? getChatFirstName(lastMsg.sender_name || adminUser?.name || 'Pengelola')
                                                          : lastMsg.sender === 'system'
                                                            ? 'Sistem Otomatis Catavor'
                                                            : (lastMsg.sender_name || (lastMsg.sender === 'agent' || lastMsg.sender === 'support' ? 'Catavor Official Support' : 'User'))}:
                                                      </strong> {lastMsg.message}
                                                    </p>
                                                  )}

                                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '0.45rem', borderTop: '1px dashed var(--border-light)', fontSize: '0.68rem', color: 'var(--text-muted)', flexWrap: 'wrap', gap: '0.35rem' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                                                      {(() => {
                                                        const catMeta = getTicketCategoryMeta(ticket.category);
                                                        return (
                                                          <span style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '0.25rem',
                                                            fontSize: '0.64rem',
                                                            fontWeight: 700,
                                                            padding: '0.12rem 0.45rem',
                                                            borderRadius: '4px',
                                                            backgroundColor: catMeta.bg,
                                                            color: catMeta.color,
                                                            border: catMeta.border,
                                                            whiteSpace: 'nowrap'
                                                          }}>
                                                            <Tag size={10} style={{ color: catMeta.color, flexShrink: 0 }} />
                                                            <span>{catMeta.label}</span>
                                                          </span>
                                                        );
                                                      })()}
                                                      {ticket.store && (
                                                        <span style={{
                                                          display: 'inline-flex',
                                                          alignItems: 'center',
                                                          gap: '0.25rem',
                                                          fontSize: '0.64rem',
                                                          fontWeight: 700,
                                                          padding: '0.12rem 0.4rem',
                                                          borderRadius: '4px',
                                                          backgroundColor: 'rgba(14, 165, 233, 0.1)',
                                                          color: 'var(--status-info-text, #0369a1)',
                                                          border: '1px solid rgba(14, 165, 233, 0.25)'
                                                        }}>
                                                          <Store size={10} color="var(--status-info-text, #0369a1)" />
                                                          <span>{resolveTicketStoreTitle(ticket)}</span>
                                                          <span style={{
                                                            fontSize: '0.52rem',
                                                            padding: '0.04rem 0.28rem',
                                                            borderRadius: '3px',
                                                            background: ['enterprise', 'pro_business'].includes(ticket.store.plan || '')
                                                              ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)'
                                                              : ['pro', 'pro_starter'].includes(ticket.store.plan || '')
                                                                ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)'
                                                                : 'rgba(148, 163, 184, 0.2)',
                                                            color: ['enterprise', 'pro_business', 'pro', 'pro_starter'].includes(ticket.store.plan || '') ? '#ffffff' : 'var(--text-secondary)',
                                                            fontWeight: 800,
                                                            letterSpacing: '0.03em'
                                                          }}>
                                                            {String(ticket.store.plan || 'FREE').toUpperCase()}
                                                          </span>
                                                        </span>
                                                      )}
                                                    </div>
                                                    <span style={{ fontWeight: isUnread ? 700 : 400, color: isUnread ? 'var(--status-info-text, #0369a1)' : 'var(--text-muted)' }}>
                                                      {resolveTicketMessageCount(ticket)} Pesan &bull; {ticket.updated_at}
                                                    </span>
                                                  </div>
                                                </div>
                                              );
                                            })}
                                          </div>

                                          {/* Pagination Controls Mobile */}
                                          {ticketTotalPages > 1 && (
                                            <div style={{
                                              display: 'flex',
                                              alignItems: 'center',
                                              justifyContent: 'space-between',
                                              padding: '0.85rem 0.25rem 0.25rem',
                                              marginTop: '0.65rem',
                                              borderTop: '1px solid var(--border-light)',
                                              fontSize: '0.78rem'
                                            }}>
                                              <button
                                                type="button"
                                                disabled={ticketPage <= 1 || loadingTickets}
                                                onClick={() => {
                                                  const newP = Math.max(1, ticketPage - 1);
                                                  setTicketPage(newP);
                                                }}
                                                style={{
                                                  minHeight: '44px',
                                                  padding: '0.4rem 0.9rem',
                                                  borderRadius: '0.6rem',
                                                  border: '1px solid var(--border-light)',
                                                  backgroundColor: ticketPage <= 1 ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.08)',
                                                  color: ticketPage <= 1 ? 'var(--text-muted)' : 'var(--text-primary)',
                                                  cursor: ticketPage <= 1 ? 'not-allowed' : 'pointer',
                                                  fontWeight: 700,
                                                  fontSize: '0.74rem'
                                                }}
                                              >
                                                &larr; Prev
                                              </button>

                                              <span style={{ color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.72rem' }}>
                                                Hal {ticketPage} / {ticketTotalPages} ({ticketTotalItems})
                                              </span>

                                              <button
                                                type="button"
                                                disabled={ticketPage >= ticketTotalPages || loadingTickets}
                                                onClick={() => {
                                                  const newP = Math.min(ticketTotalPages, ticketPage + 1);
                                                  setTicketPage(newP);
                                                }}
                                                style={{
                                                  minHeight: '44px',
                                                  padding: '0.4rem 0.9rem',
                                                  borderRadius: '0.6rem',
                                                  border: '1px solid var(--border-light)',
                                                  backgroundColor: ticketPage >= ticketTotalPages ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.08)',
                                                  color: ticketPage >= ticketTotalPages ? 'var(--text-muted)' : 'var(--text-primary)',
                                                  cursor: ticketPage >= ticketTotalPages ? 'not-allowed' : 'pointer',
                                                  fontWeight: 700,
                                                  fontSize: '0.74rem'
                                                }}
                                              >
                                                Next &rarr;
                                              </button>
                                            </div>
                                          )}
                                        </>
                                      )}
                                    </div>
                                  )}

                                  {/* Official Contact Sheet (Mobile) */}
                                  <React.Suspense fallback={null}><OfficialContactSheet
                                    isOpen={showOfficialContactSheet}
                                    onClose={() => setShowOfficialContactSheet(false)}
                                    showToast={showToast}
                                    platformSettings={platformSettings}
                                  /></React.Suspense>

                                  {/* Mobile Slide-Up Bottom Sheet: Confirm Close Ticket (Rule 7.A Compliant) */}
                                  {(confirmCloseTicketOpen || closeSheetClosing) && selectedTicket && createPortal(
                                    <div
                                      onClick={(e) => { if (e.target === e.currentTarget) triggerCloseTicketSheetDismiss(); }}
                                      style={{
                                        position: 'fixed',
                                        inset: 0,
                                        zIndex: 99999,
                                        display: 'flex',
                                        flexDirection: 'column',
                                        justifyContent: 'flex-end',
                                        backgroundColor: 'rgba(0, 0, 0, 0.65)',
                                        backdropFilter: 'blur(6px)',
                                        WebkitBackdropFilter: 'blur(6px)',
                                        opacity: closeSheetClosing ? 0 : 1,
                                        transition: 'opacity 0.26s ease',
                                        touchAction: 'none'
                                      }}
                                    >
                                      <div
                                        role="dialog"
                                        aria-modal="true"
                                        aria-labelledby="mobile-close-ticket-title"
                                        onClick={(e) => e.stopPropagation()}
                                        style={{
                                          width: '100%',
                                          maxHeight: '90dvh',
                                          backgroundColor: 'var(--bg-card, #1e293b)',
                                          borderRadius: '1.5rem 1.5rem 0 0',
                                          border: '1px solid var(--border-light, rgba(255, 255, 255, 0.12))',
                                          borderBottom: 'none',
                                          boxShadow: '0 -10px 40px rgba(0, 0, 0, 0.45)',
                                          display: 'flex',
                                          flexDirection: 'column',
                                          position: 'relative',
                                          color: 'var(--text-primary, #ffffff)',
                                          transform: closeSheetClosing ? 'translateY(100%)' : `translateY(${closeSheetDragY}px)`,
                                          transition: isCloseSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
                                          boxSizing: 'border-box',
                                          overflow: 'hidden'
                                        }}
                                      >
                                        {/* Drag Header (Clean: NO X button per Rule 7.A) */}
                                        <div
                                          onTouchStart={(e) => {
                                            closeDragStartYRef.current = e.touches[0].clientY;
                                            setIsCloseSheetDragging(true);
                                          }}
                                          onTouchMove={(e) => {
                                            if (!isCloseSheetDragging) return;
                                            const delta = e.touches[0].clientY - closeDragStartYRef.current;
                                            if (delta > 0) setCloseSheetDragY(delta);
                                            else setCloseSheetDragY(Math.max(-24, delta * 0.18));
                                          }}
                                          onTouchEnd={() => {
                                            setIsCloseSheetDragging(false);
                                            if (closeSheetDragY >= 70) triggerCloseTicketSheetDismiss();
                                            else setCloseSheetDragY(0);
                                          }}
                                          onMouseDown={(e) => {
                                            closeDragStartYRef.current = e.clientY;
                                            setIsCloseSheetDragging(true);
                                          }}
                                          onMouseMove={(e) => {
                                            if (!isCloseSheetDragging) return;
                                            const delta = e.clientY - closeDragStartYRef.current;
                                            if (delta > 0) setCloseSheetDragY(delta);
                                            else setCloseSheetDragY(Math.max(-24, delta * 0.18));
                                          }}
                                          onMouseUp={() => {
                                            setIsCloseSheetDragging(false);
                                            if (closeSheetDragY >= 70) triggerCloseTicketSheetDismiss();
                                            else setCloseSheetDragY(0);
                                          }}
                                          style={{
                                            flexShrink: 0,
                                            padding: '0.65rem 1.25rem 0.9rem',
                                            borderBottom: '1px solid var(--border-light)',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '0.7rem',
                                            touchAction: 'none'
                                          }}
                                        >
                                          <div style={{ display: 'flex', justifyContent: 'center', cursor: 'grab' }}>
                                            <div style={{ width: '44px', height: '4px', backgroundColor: 'var(--border-light, rgba(255, 255, 255, 0.25))', borderRadius: '9999px' }} />
                                          </div>
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                            <div style={{ width: '40px', height: '40px', borderRadius: '0.7rem', backgroundColor: 'rgba(16, 185, 129, 0.14)', border: '1px solid rgba(16, 185, 129, 0.35)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                              <CheckCircle2 size={20} />
                                            </div>
                                            <div>
                                              <h4 id="mobile-close-ticket-title" style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                                Tandai Tiket Selesai?
                                              </h4>
                                              <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                                                #{selectedTicket.ticket_number || selectedTicket.id}
                                              </span>
                                            </div>
                                          </div>
                                        </div>

                                        <div style={{ padding: '1.1rem 1.25rem', overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain' }}>
                                          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                                            Tiket ini akan ditutup permanen (Read-Only). Setelah ditutup, Anda bisa langsung memberikan rating pelayanan CS.
                                          </p>
                                        </div>

                                        <div style={{
                                          padding: '0.85rem 1.25rem',
                                          paddingBottom: 'max(20px, calc(20px + env(safe-area-inset-bottom, 0px)))',
                                          borderTop: '1px solid var(--border-light)',
                                          display: 'grid',
                                          gridTemplateColumns: '1fr 1.25fr',
                                          gap: '0.75rem',
                                          flexShrink: 0
                                        }}>
                                          <button
                                            type="button"
                                            className="btn-secondary"
                                            disabled={isClosingTicket}
                                            onClick={triggerCloseTicketSheetDismiss}
                                            style={{ minHeight: '44px', borderRadius: '0.65rem', fontSize: '0.84rem', fontWeight: 700 }}
                                          >
                                            Batal
                                          </button>
                                          <button
                                            type="button"
                                            className="btn-primary"
                                            disabled={isClosingTicket}
                                            onClick={handleConfirmCloseTicketMobile}
                                            style={{ minHeight: '44px', borderRadius: '0.65rem', fontSize: '0.84rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', backgroundColor: '#059669' }}
                                          >
                                            {isClosingTicket ? <Loader size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
                                            <span>Ya, Tutup Tiket</span>
                                          </button>
                                        </div>
                                      </div>
                                    </div>,
                                    document.body
                                  )}

                                </div>
                                </ErrorBoundary>
                              )}
    </>
  );
};

export default MobileMerchantHelpView;
