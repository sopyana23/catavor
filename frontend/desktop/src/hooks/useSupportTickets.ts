import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { generateSupportIdempotencyKey } from '../../../shared/support/supportHelpers';
import type { DocumentPreviewData } from '../components/DocumentPreviewModal';
import type { SupportTicket, TicketAttachment } from '../constants/catalogCoreDefaults';
import type { MerchantComplianceData } from '../../../shared/compliance/MerchantComplianceComponents';
import { API_BASE } from '../utils/apiClient';
import { getSuspensionCaseId } from '../utils/appRouteHelpers';
interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export function useSupportTickets(ctx: {
  adminTab: any;
  adminUser: any;
  desktopActiveTicketRef: React.MutableRefObject<any>;
  desktopFetchSupportTicketsRef: React.MutableRefObject<any>;
  desktopFetchTicketDetailsRef: React.MutableRefObject<any>;
  desktopFetchTicketsPingRef: React.MutableRefObject<any>;
  desktopIsFetchingTicketDetailsRef: React.MutableRefObject<any>;
  desktopIsFetchingTicketsRef: React.MutableRefObject<any>;
  desktopLastTicketsFetchTimeRef: React.MutableRefObject<any>;
  desktopSuspendedView: any;
  dynamicPlatformFavicon: any;
  faunas: any[];
  getStoreSlug: (...args: any[]) => any;
  handleClearSelectedNotification: (...args: any[]) => any;
  isStoreOwner: any;
  isSuspendedAccount: any;
  setAdminTab: FlexibleSetter;
  setDesktopSuspendedView: FlexibleSetter;
  setIsDetailActive: FlexibleSetter;
  setSelectedFauna: FlexibleSetter;
  setView: FlexibleSetter;
  settings: any;
  showToast: (...args: any[]) => any;
  storeSlug: any;
  token: any;
  userStores: any[];
  view: any;
}, fwdRef: React.MutableRefObject<any>) {
  const { adminTab, adminUser, desktopActiveTicketRef, desktopFetchSupportTicketsRef, desktopFetchTicketDetailsRef, desktopFetchTicketsPingRef, desktopIsFetchingTicketDetailsRef, desktopIsFetchingTicketsRef, desktopLastTicketsFetchTimeRef, desktopSuspendedView, dynamicPlatformFavicon, faunas, getStoreSlug, handleClearSelectedNotification, isStoreOwner, isSuspendedAccount, setAdminTab, setDesktopSuspendedView, setIsDetailActive, setSelectedFauna, setView, settings, showToast, storeSlug, token, userStores, view } = ctx;
  const getAuthHeaders = (...args: any[]) => fwdRef.current.getAuthHeaders(...args);
  const openEditModal = (...args: any[]) => fwdRef.current.openEditModal(...args);
  const setActiveImageIndex = (...args: any[]) => fwdRef.current.setActiveImageIndex(...args);

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(() => {
      if (typeof window !== 'undefined') {
        try {
          const urlParams = new URLSearchParams(window.location.search);
          const ticketParam = urlParams.get('ticket');
          if (ticketParam) {
            const cached = sessionStorage.getItem('catavor_merchant_active_ticket_data');
            if (cached) {
              const parsed = JSON.parse(cached);
              if (parsed && (String(parsed.id) === String(ticketParam) || (parsed.ticket_number && parsed.ticket_number.toLowerCase() === String(ticketParam).toLowerCase()))) {
                return parsed;
              }
            }
          }
        } catch {}
      }
      return null;
    });
  const [loadingTickets, setLoadingTickets] = useState<boolean>(false);
  const [ticketFilter, setTicketFilter] = useState<'all' | 'active' | 'resolved'>('all');
  const [ticketSearch, setTicketSearch] = useState<string>('');
  const [debouncedTicketSearch, setDebouncedTicketSearch] = useState<string>('');
  const [ticketPage, setTicketPage] = useState<number>(1);
  const [ticketTotalPages, setTicketTotalPages] = useState<number>(1);
  const [ticketTotalItems, setTicketTotalItems] = useState<number>(0);
  const [ticketLimit, setTicketLimit] = useState<number>(15);
  const [ticketJumpPage, setTicketJumpPage] = useState<string>('');
  const [ticketMetrics, setTicketMetrics] = useState<{ total: number; active: number; resolved: number }>({ total: 0, active: 0, resolved: 0 });
  const [prevTicketFilter, setPrevTicketFilter] = useState(ticketFilter);
  if (prevTicketFilter !== ticketFilter) {
    setPrevTicketFilter(ticketFilter);
    setTicketPage(1);
  }
  useEffect(() => {
      const timer = setTimeout(() => {
        const nextQ = ticketSearch.trim();
        setDebouncedTicketSearch((prev) => {
          if (prev !== nextQ) {
            setTicketPage(1);
          }
          return nextQ;
        });
      }, 350);
      return () => clearTimeout(timer);
    }, [ticketSearch]);
  const [showCreateTicketModal, setShowCreateTicketModal] = useState<boolean>(false);
  const [showOfficialContactModal, setShowOfficialContactModal] = useState<boolean>(false);
  const [ticketReplyText, setTicketReplyText] = useState<string>('');
  const merchantTicketTextareaRef = useRef<HTMLTextAreaElement>(null);
  const desktopTicketChatContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const hasSelectedTicket = Boolean(selectedTicket);
  const selectedTicketScrollId = selectedTicket?.id ?? null;
  const selectedTicketMsgCount = selectedTicket?.messages?.length ?? 0;
  useEffect(() => {
      if (!hasSelectedTicket) return;
      void selectedTicketScrollId;
      void selectedTicketMsgCount;
      const timer = setTimeout(() => {
        if (messagesEndRef.current) {
          messagesEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
        } else if (desktopTicketChatContainerRef.current) {
          try {
            desktopTicketChatContainerRef.current.scrollTo({
              top: desktopTicketChatContainerRef.current.scrollHeight,
              behavior: 'smooth'
            });
          } catch {
            desktopTicketChatContainerRef.current.scrollTop = desktopTicketChatContainerRef.current.scrollHeight;
          }
        }
      }, 120);
      return () => clearTimeout(timer);
    }, [hasSelectedTicket, selectedTicketScrollId, selectedTicketMsgCount]);
  useEffect(() => {
      if (merchantTicketTextareaRef.current) {
        if (!ticketReplyText) {
          merchantTicketTextareaRef.current.style.height = 'auto';
        } else {
          merchantTicketTextareaRef.current.style.height = 'auto';
          merchantTicketTextareaRef.current.style.height = `${Math.min(merchantTicketTextareaRef.current.scrollHeight, 140)}px`;
        }
      }
    }, [ticketReplyText]);
  const [ticketNewAttachments, setTicketNewAttachments] = useState<TicketAttachment[]>([]);
  const [ticketReplyAttachments, setTicketReplyAttachments] = useState<TicketAttachment[]>([]);
  const prevTicketNewAttachmentsRef = useRef<TicketAttachment[]>([]);
  const prevTicketReplyAttachmentsRef = useRef<TicketAttachment[]>([]);
  useEffect(() => {
      const prevNew = prevTicketNewAttachmentsRef.current;
      prevTicketNewAttachmentsRef.current = ticketNewAttachments;
      if (prevNew.length > 0) {
        void import('../../../shared/upload/deferredImageUpload').then(({ revokeRemovedAttachmentBlobUrls }) => {
          revokeRemovedAttachmentBlobUrls(prevNew, ticketNewAttachments);
        });
      }
    }, [ticketNewAttachments]);
  useEffect(() => {
      const prevReply = prevTicketReplyAttachmentsRef.current;
      prevTicketReplyAttachmentsRef.current = ticketReplyAttachments;
      if (prevReply.length > 0) {
        void import('../../../shared/upload/deferredImageUpload').then(({ revokeRemovedAttachmentBlobUrls }) => {
          revokeRemovedAttachmentBlobUrls(prevReply, ticketReplyAttachments);
        });
      }
    }, [ticketReplyAttachments]);
  useEffect(() => () => {
      const newAtts = prevTicketNewAttachmentsRef.current;
      const replyAtts = prevTicketReplyAttachmentsRef.current;
      if (newAtts.length > 0 || replyAtts.length > 0) {
        void import('../../../shared/upload/deferredImageUpload').then(({ revokeAttachmentBlobUrls }) => {
          revokeAttachmentBlobUrls(newAtts);
          revokeAttachmentBlobUrls(replyAtts);
        });
      }
    }, []);
  const [isUploadingAttachment, setIsUploadingAttachment] = useState<boolean>(false);
  const [isSubmittingTicket, setIsSubmittingTicket] = useState<boolean>(false);
  const [isSubmittingReply, setIsSubmittingReply] = useState<boolean>(false);
  const [csatRating, setCsatRating] = useState<number>(() => selectedTicket?.rating || 5);
  const [csatComment, setCsatComment] = useState<string>(() => selectedTicket?.rating_comment || '');
  const [isSubmittingCSAT, setIsSubmittingCSAT] = useState<boolean>(false);
  const [csatHoverRating, setCsatHoverRating] = useState<number>(0);
  const selectedTicketId = selectedTicket?.id;
  const [prevCsatTicketId, setPrevCsatTicketId] = useState(selectedTicketId);
  if (prevCsatTicketId !== selectedTicketId) {
    setPrevCsatTicketId(selectedTicketId);
    if (selectedTicket) {
      setCsatRating(selectedTicket.rating || 5);
      setCsatComment(selectedTicket.rating_comment || '');
      setCsatHoverRating(0);
    }
  }
  const handleSubmitCSAT = async (ticketId: string | number) => {
      const { runHandleSubmitCSAT } = await import('../actions/desktopDeferredActions');
      return runHandleSubmitCSAT(ticketId, { csatComment, csatRating, getAuthHeaders, setIsSubmittingCSAT, setSelectedTicket, setTickets, showToast, token });
    };
  const [docPreview, setDocPreview] = useState<DocumentPreviewData | null>(null);
  const supportAttachmentSrc = (att: any): string => {
      if (!att) return '';
      if (att.blob_url || att.blobUrl) return att.blob_url || att.blobUrl;
      if (att.id) return `/api/support/attachments/${att.id}`;
      return att.file_url || '';
    };
  const openDocumentPreview = async (att: any) => {
      const { runOpenDocumentPreview } = await import('../actions/desktopDeferredActions');
      return runOpenDocumentPreview(att, { setDocPreview, supportAttachmentSrc });
    };
  const handleDownloadDocument = async (att: any, e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      const { runHandleDownloadDocument } = await import('../actions/desktopDeferredActions');
      return runHandleDownloadDocument(att, e, { token });
    };
  const [attachmentLightbox, setAttachmentLightbox] = useState<{
      isOpen: boolean;
      images: { file_url: string; file_name?: string }[];
      currentIndex: number;
    } | null>(null);
  const openAttachmentLightbox = (
      images?: any[],
      indexOrTarget: number | string | any = 0
    ) => {
      if (!images || images.length === 0) return;
      let selected: any = images[0];
      if (typeof indexOrTarget === 'number') {
        selected = images[indexOrTarget] || images[0];
      } else if (typeof indexOrTarget === 'string') {
        selected = images.find(img => img.file_url === indexOrTarget || String(img.id) === indexOrTarget) || images[0];
      } else if (indexOrTarget && typeof indexOrTarget === 'object') {
        selected = images.find(img => (indexOrTarget.id && img.id === indexOrTarget.id) || (indexOrTarget.file_url && img.file_url === indexOrTarget.file_url)) || indexOrTarget;
      }
      openDocumentPreview(selected);
    };
  const closeAttachmentLightbox = () => {
      setAttachmentLightbox(null);
    };
  const handleDownloadAttachmentImage = (url: string, filename?: string) => {
      try {
        const a = document.createElement('a');
        a.href = url;
        a.download = filename || 'lampiran-tiket.jpg';
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } catch {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    };
  const supportCreateIdemRef = useRef<string>(generateSupportIdempotencyKey('tk'));
  const supportReplyIdemRef = useRef<string>(generateSupportIdempotencyKey('rp'));
  const [newTicketForm, setNewTicketForm] = useState<{
      subject: string;
      category: string;
      priority: string;
      message: string;
    }>({
      subject: '',
      category: 'technical',
      priority: 'medium',
      message: ''
    });
  const [prevAppealFormSync, setPrevAppealFormSync] = useState({
    showCreateTicketModal,
    dormancyStatus: settings.dormancy_status,
    isSuspended: settings.is_suspended,
    storeTitle: settings.store_title,
    storeSlug
  });
  if (
    prevAppealFormSync.showCreateTicketModal !== showCreateTicketModal ||
    prevAppealFormSync.dormancyStatus !== settings.dormancy_status ||
    prevAppealFormSync.isSuspended !== settings.is_suspended ||
    prevAppealFormSync.storeTitle !== settings.store_title ||
    prevAppealFormSync.storeSlug !== storeSlug
  ) {
    setPrevAppealFormSync({
      showCreateTicketModal,
      dormancyStatus: settings.dormancy_status,
      isSuspended: settings.is_suspended,
      storeTitle: settings.store_title,
      storeSlug
    });
    if (showCreateTicketModal && (settings.dormancy_status === 'suspended' || settings.is_suspended)) {
      const appealSub = `Banding Kepatuhan: Peninjauan Pembekuan Profil Katalog (${settings.store_title || storeSlug || 'Katalog'})`;
      const appealMsg = `Halo Tim Kepatuhan & Bantuan Platform Catavor,\n\nSaya selaku pengelola profil katalog mengajukan permohonan peninjauan kembali atas penangguhan/pembekuan pada profil katalog kami:\n- Nama Profil Katalog: ${settings.store_title || '-'}\n- Status Terdeteksi: ${settings.dormancy_status || 'suspended'}\n\nKami siap memberikan bukti kepatuhan atau melakukan perbaikan katalog yang diperlukan sesuai panduan komunitas platform.\n\nTerima kasih atas perhatian dan dukungannya.`;

      setNewTicketForm(prev => ({
        subject: (!prev.subject || !prev.subject.trim() || prev.subject.includes('Banding Kepatuhan')) ? appealSub : prev.subject,
        category: 'compliance',
        priority: 'high',
        message: (!prev.message || !prev.message.trim()) ? appealMsg : prev.message
      }));
    }
  }
        const prevTicketMessagesRef = useRef<Record<string, number>>({});
  const isFirstTicketLoadRef = useRef<boolean>(true);
  const readTicketIdsRef = useRef<Set<string | number>>(new Set());
  const [readTicketIds, setReadTicketIds] = useState<Set<string>>(() => new Set());
  const markTicketIdRead = useCallback((id: string | number) => {
      const s = String(id);
      readTicketIdsRef.current.add(id);
      readTicketIdsRef.current.add(s);
      setReadTicketIds(prev => {
        if (prev.has(s)) return prev;
        const next = new Set(prev);
        next.add(s);
        return next;
      });
    }, []);
  const unmarkTicketIdRead = useCallback((id: string | number) => {
      const s = String(id);
      readTicketIdsRef.current.delete(id);
      readTicketIdsRef.current.delete(s);
      setReadTicketIds(prev => {
        if (!prev.has(s)) return prev;
        const next = new Set(prev);
        next.delete(s);
        return next;
      });
    }, []);
  const playSupportChime = () => {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, ctx.currentTime);
        osc.frequency.setValueAtTime(880, ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.33);
      } catch {}
    };
  const fetchSupportTickets = async (silent: boolean = false, pageToFetch: number = ticketPage) => {
      const { runFetchSupportTickets } = await import('../actions/desktopDeferredActions');
      return runFetchSupportTickets(silent, pageToFetch, { adminUser, debouncedTicketSearch, desktopIsFetchingTicketsRef, desktopLastTicketsFetchTimeRef, dynamicPlatformFavicon, fetchTicketDetails, getAuthHeaders, getStoreSlug, isFirstTicketLoadRef, playSupportChime, prevTicketMessagesRef, readTicketIdsRef, selectedTicket, setAdminTab, setLoadingTickets, setSelectedTicket, setTicketMetrics, setTicketTotalItems, setTicketTotalPages, setTickets, showToast, storeSlug, ticketFilter, ticketLimit, ticketPage, token, unmarkTicketIdRead });
    };
  const fetchTicketDetails = async (ticketId: number | string) => {
      const { runFetchTicketDetails } = await import('../actions/desktopDeferredActions');
      return runFetchTicketDetails(ticketId, { adminUser, desktopFetchTicketsPingRef, desktopIsFetchingTicketDetailsRef, getAuthHeaders, markTicketIdRead, readTicketIdsRef, setSelectedTicket, setSupportUnreadCount, setTickets, token });
    };
  const ticketsLatestRef = useRef({
    fetchSupportTickets,
    fetchTicketDetails,
    ticketsLength: tickets.length,
    getAuthHeaders,
    getStoreSlug,
  });
  useLayoutEffect(() => {
    desktopActiveTicketRef.current = selectedTicket?.id || null;
    desktopFetchTicketDetailsRef.current = fetchTicketDetails;
    desktopFetchSupportTicketsRef.current = fetchSupportTickets;
    ticketsLatestRef.current = {
      fetchSupportTickets,
      fetchTicketDetails,
      ticketsLength: tickets.length,
      getAuthHeaders,
      getStoreSlug,
    };
  });
  const extractTicketFromNotif = (item: any): string | null => {
      if (!item) return null;
      if (item.action_url) {
        const urlMatch = item.action_url.match(/(?:support_ticket|ticket)=([^&#]+)/i);
        if (urlMatch && urlMatch[1]) return decodeURIComponent(urlMatch[1]);
      }
      const combined = `${item.title || ''} ${item.message || ''} ${item.detail_content || ''}`;
      const codeMatch = combined.match(/#?(TCK-\d{8}-\d+)/i);
      if (codeMatch && codeMatch[1]) return codeMatch[1];
      if (item.ticket_number || item.ticket_id) return String(item.ticket_number || item.ticket_id);
      return null;
    };
  const handleOpenFixItem = async (notif: any) => {
      const { runHandleOpenFixItem } = await import('../actions/desktopDeferredActions');
      return runHandleOpenFixItem(notif, { faunas, getStoreSlug, handleClearSelectedNotification, openEditModal, setActiveImageIndex, setAdminTab, setIsDetailActive, setSelectedFauna, setView, showToast, storeSlug });
    };
  const handleOpenAppealTicket = async (notif: any) => {
      const { runHandleOpenAppealTicket } = await import('../actions/desktopDeferredActions');
      return runHandleOpenAppealTicket(notif, { fetchTicketDetails, getStoreSlug, handleClearSelectedNotification, handleStartOrOpenAppeal, isSuspendedAccount, setAdminTab, setNewTicketForm, setSelectedTicket, setShowCreateTicketModal, showToast, tickets });
    };
  const handleNavigateToTicketFromNotif = async (notifItem: any) => {
      const { runHandleNavigateToTicketFromNotif } = await import('../actions/desktopDeferredActions');
      return runHandleNavigateToTicketFromNotif(notifItem, { extractTicketFromNotif, fetchTicketDetails, getStoreSlug, handleClearSelectedNotification, setAdminTab, setSelectedTicket, setShowCreateTicketModal, tickets });
    };
  useEffect(() => {
      if (!token || (adminTab !== 'help' && !isSuspendedAccount)) return;
      void debouncedTicketSearch;
      void ticketFilter;
      void storeSlug;
      void ticketLimit;
      ticketsLatestRef.current.fetchSupportTickets(ticketsLatestRef.current.ticketsLength > 0, ticketPage);
    }, [adminTab, isSuspendedAccount, token, debouncedTicketSearch, ticketFilter, storeSlug, ticketPage, ticketLimit]);

  const resolvedStoreSlug = (storeSlug || getStoreSlug() || '').toLowerCase();
  const complianceUserId = adminUser?.id;
  const [complianceSnapshot, setComplianceSnapshot] = useState<{ slug: string; userId?: number; data: MerchantComplianceData } | null>(null);
  const complianceData = isSuspendedAccount && token && complianceSnapshot
    && complianceSnapshot.userId === complianceUserId && complianceSnapshot.slug === resolvedStoreSlug
    ? complianceSnapshot.data : null;
  if (complianceSnapshot && !complianceData) setComplianceSnapshot(null);

  useEffect(() => {
      if (!token || !isSuspendedAccount || !resolvedStoreSlug) {
        return;
      }
      let active = true;
      fetch(`${API_BASE}/stores/compliance`, {
        credentials: 'include',
        headers: {
          ...(ticketsLatestRef.current.getAuthHeaders() || {}),
          Accept: 'application/json',
          'X-Store-Slug': resolvedStoreSlug,
        },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (active && json?.success && json?.data) {
            setComplianceSnapshot({ userId: complianceUserId, slug: resolvedStoreSlug, data: json.data });
          }
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [token, isSuspendedAccount, resolvedStoreSlug, complianceUserId, desktopSuspendedView]);
  useEffect(() => {
      const isChatActive = adminTab === 'help' || (isSuspendedAccount && desktopSuspendedView === 'chat');
      if (!token || !isChatActive) return;
      void debouncedTicketSearch;
      void ticketFilter;
      void storeSlug;
  
      const intervalMs = (isSuspendedAccount && desktopSuspendedView === 'chat') ? 8000 : 45000;
      const timer = setInterval(() => {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        if (selectedTicket?.id) {
          ticketsLatestRef.current.fetchTicketDetails(selectedTicket.id);
        }
        ticketsLatestRef.current.fetchSupportTickets(true, ticketPage);
      }, intervalMs);
  
      const handleVisibility = () => {
        if (document.visibilityState === 'visible' && (adminTab === 'help' || (isSuspendedAccount && desktopSuspendedView === 'chat'))) {
          if (selectedTicket?.id) {
            ticketsLatestRef.current.fetchTicketDetails(selectedTicket.id);
          }
          ticketsLatestRef.current.fetchSupportTickets(true, ticketPage);
        }
      };
      document.addEventListener('visibilitychange', handleVisibility);
  
      return () => {
        clearInterval(timer);
        document.removeEventListener('visibilitychange', handleVisibility);
      };
    }, [adminTab, token, isSuspendedAccount, desktopSuspendedView, selectedTicket?.id, ticketPage, debouncedTicketSearch, ticketFilter, storeSlug]);
  const handleUploadSupportAttachment = async (files: FileList | null, isReply: boolean = false) => {
      const { runHandleUploadSupportAttachment } = await import('../actions/desktopDeferredActions');
      return runHandleUploadSupportAttachment(files, isReply, { getStoreSlug, setIsUploadingAttachment, setTicketNewAttachments, setTicketReplyAttachments, showToast, storeSlug, ticketNewAttachments, ticketReplyAttachments });
    };
  const filteredTickets = useMemo(() => {
      return tickets;
    }, [tickets]);
  const [supportUnreadCount, setSupportUnreadCount] = useState<number>(0);
  const fetchTicketsPing = useCallback(async () => {
      const { runFetchTicketsPing } = await import('../actions/desktopDeferredActions');
      const { getAuthHeaders: latestGetAuthHeaders, getStoreSlug: latestGetStoreSlug } = ticketsLatestRef.current;
      return runFetchTicketsPing({ getAuthHeaders: latestGetAuthHeaders, getStoreSlug: latestGetStoreSlug, isStoreOwner, setSupportUnreadCount, storeSlug, token, view });
    }, [token, isStoreOwner, view, storeSlug]);
  useLayoutEffect(() => {
    desktopFetchTicketsPingRef.current = fetchTicketsPing;
  });
  useEffect(() => {
      if (!token || !isStoreOwner || view !== 'admin') return;
      fetchTicketsPing();
      const interval = setInterval(() => {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        fetchTicketsPing();
      }, 60000);
  
      return () => clearInterval(interval);
    }, [fetchTicketsPing, token, isStoreOwner, view]);
  const unreadTicketsCount = useMemo(() => {
      const listCount = tickets.filter(t => {
        if (readTicketIds.has(String(t.id))) return false;
        if (resolvedStoreSlug && t.store?.slug && t.store.slug.toLowerCase() !== resolvedStoreSlug) return false;
        return Boolean(t.has_unread || (t.unread_count && t.unread_count > 0));
      }).length;
      return Math.max(listCount, supportUnreadCount);
    }, [tickets, supportUnreadCount, resolvedStoreSlug, readTicketIds]);
  const currentSuspensionCaseId = useMemo(() => {
      return getSuspensionCaseId(settings, userStores?.find(s => s.slug?.toLowerCase() === resolvedStoreSlug));
    }, [settings, userStores, resolvedStoreSlug]);
  const isRealHumanAdminMessage = (m: any): boolean => {
      if (!m) return false;
      const senderType = String(m.sender_type || m.sender || '').toLowerCase();
      const senderName = String(m.sender_name || m.sender?.name || '').toLowerCase();
      
      // Abaikan pesan bot, auto-reply, dan notifikasi sistem
      if (senderType === 'system' || senderType === 'bot' || m.is_bot === true) return false;
      if (senderName.includes('bot') || senderName.includes('sistem') || senderName.includes('auto-reply')) return false;
  
      // Pesan dari real human admin / staff kepatuhan
      return senderType === 'agent' || senderType === 'support' || senderType === 'admin';
    };
  const suspendedAppealInfo = useMemo(() => {
      const policyFallback = complianceData?.appeal_policy || null;
      if (!isSuspendedAccount) {
        return {
          activeAppeal: null,
          hasAdminReply: false,
          unreadCount: 0,
          caseId: currentSuspensionCaseId,
          appealDecision: '' as '' | 'approved' | 'rejected',
          decisionOfficialReason: '',
          isAppealResolved: false,
          isAppealRejected: false,
          appealPolicy: policyFallback,
          complianceData,
        };
      }
      const currentStoreSlug = resolvedStoreSlug;
      const currentStoreObj = userStores?.find(s => s.slug?.toLowerCase() === currentStoreSlug);
      const currentStoreId = currentStoreObj?.id;
  
      // 1. Prioritas utama: cari tiket banding terbaru yang mencantumkan ID kasus suspend saat ini (termasuk yang sudah diputuskan)
      let appeal = tickets.find(t => {
        const isCurrentStore = (!t.store_id && !currentStoreId) || 
          (currentStoreId && t.store_id === currentStoreId) || 
          (t.store?.slug || '').toLowerCase() === currentStoreSlug;
        if (!isCurrentStore) return false;
        return (t.subject || '').includes(currentSuspensionCaseId);
      });
  
      // 2. Fallback: cocokkan tiket kepatuhan/banding terbaru pada episode suspend saat ini (termasuk resolved/rejected agar histori tidak hilang)
      if (!appeal) {
        appeal = tickets.find(t => {
          const isCurrentStore = (!t.store_id && !currentStoreId) || 
            (currentStoreId && t.store_id === currentStoreId) || 
            (t.store?.slug || '').toLowerCase() === currentStoreSlug;
          if (!isCurrentStore) return false;
  
          const subj = t.subject || '';
          if (subj.includes('SUSP-') && !subj.includes(currentSuspensionCaseId)) return false;
  
          const cat = (t.category || '').toLowerCase();
          const isAppealTicket = cat === 'appeal' ||
            cat === 'catalog_help' || 
            cat === 'compliance' ||
            subj.toLowerCase().includes('banding') || 
            subj.toLowerCase().includes('pembekuan') || 
            subj.toLowerCase().includes('suspend');
          if (!isAppealTicket) return false;
  
          if (settings.dormancy_suspended_at) {
            const suspendedTime = new Date(settings.dormancy_suspended_at).getTime();
            const ticketTime = new Date(t.created_at).getTime();
            if (ticketTime < suspendedTime - 2 * 60 * 1000) return false;
          }
          return true;
        });
      }
  
      // 3. Fallback dari /api/stores/compliance apabila tiket belum selesai dimuat atau halaman difilter
      const compAppeal = complianceData?.active_appeal;
      const effectiveAppeal: SupportTicket | null = appeal || (compAppeal ? {
        id: compAppeal.id,
        ticket_number: compAppeal.ticket_number,
        subject: compAppeal.subject,
        category: 'compliance',
        priority: 'high',
        status: compAppeal.status,
        appeal_decision: compAppeal.decision,
        decision_official_reason: compAppeal.official_reason,
        decided_at: compAppeal.decided_at,
        decided_by: compAppeal.decided_by,
        resolved_at: compAppeal.resolved_at,
        created_at: compAppeal.created_at,
        updated_at: compAppeal.updated_at,
        messages: [],
      } : null);

      if (!effectiveAppeal) {
        return {
          activeAppeal: null,
          hasAdminReply: false,
          unreadCount: 0,
          caseId: currentSuspensionCaseId,
          appealDecision: '' as '' | 'approved' | 'rejected',
          decisionOfficialReason: '',
          isAppealResolved: false,
          isAppealRejected: false,
          appealPolicy: policyFallback,
          complianceData,
        };
      }
  
      const isMarkedReadInSession = readTicketIds.has(String(effectiveAppeal.id));
      const msgs = effectiveAppeal.messages || [];
      
      // Status "Ada Tanggapan" hanya VALID jika ada pesan dari real admin manusia, bukan bot/sistem
      const hasAdminReply = msgs.some(m => isRealHumanAdminMessage(m));
  
      let unreadCount = 0;
      if (!isMarkedReadInSession && !(desktopSuspendedView === 'chat' && selectedTicket?.id === effectiveAppeal.id)) {
        const unreadFromRealAdmin = msgs.filter(m => isRealHumanAdminMessage(m) && !m.read_at).length;
        if (unreadFromRealAdmin > 0) {
          unreadCount = unreadFromRealAdmin;
        } else if (hasAdminReply && typeof effectiveAppeal.unread_count === 'number' && effectiveAppeal.unread_count > 0) {
          unreadCount = effectiveAppeal.unread_count;
        }
      }

      const appealDecision = (effectiveAppeal.appeal_decision || compAppeal?.decision || '') as '' | 'approved' | 'rejected';
      const decisionOfficialReason = effectiveAppeal.decision_official_reason || compAppeal?.official_reason || '';
      const isAppealResolved = effectiveAppeal.status === 'resolved' || effectiveAppeal.status === 'closed';
      const isAppealRejected = isAppealResolved && appealDecision === 'rejected';
  
      return {
        activeAppeal: effectiveAppeal,
        hasAdminReply,
        unreadCount,
        caseId: currentSuspensionCaseId,
        appealDecision,
        decisionOfficialReason,
        isAppealResolved,
        isAppealRejected,
        appealPolicy: policyFallback,
        complianceData,
      };
    }, [isSuspendedAccount, tickets, complianceData, userStores, resolvedStoreSlug, settings.dormancy_suspended_at, currentSuspensionCaseId, desktopSuspendedView, selectedTicket?.id, readTicketIds]);

  useEffect(() => {
      if (!token || !isSuspendedAccount || desktopSuspendedView !== 'chat') return;
      const targetId = suspendedAppealInfo.activeAppeal?.id;
      if (!targetId) return;
    if (String(selectedTicketId) !== String(targetId) || selectedTicketMsgCount === 0) {
        ticketsLatestRef.current.fetchTicketDetails(targetId);
      }
    }, [token, isSuspendedAccount, desktopSuspendedView, suspendedAppealInfo.activeAppeal?.id, selectedTicketId, selectedTicketMsgCount]);

  const [isStartingAppeal, setIsStartingAppeal] = useState(false);
  const handleStartOrOpenAppeal = async (forceNewReappeal: boolean = false) => {
      const { runHandleStartOrOpenAppeal } = await import('../actions/desktopDeferredActions');
      return runHandleStartOrOpenAppeal({
        forceNewReappeal,
        storeSlug,
        getStoreSlug,
        userStores,
        currentSuspensionCaseId,
        settings,
        suspendedAppealInfo,
        tickets,
        setSelectedTicket,
        fetchTicketDetails,
        setShowCreateTicketModal,
        setDesktopSuspendedView,
        setIsStartingAppeal,
        getAuthHeaders,
        showToast,
        setTickets,
      });
    };

  return {
    attachmentLightbox,
    closeAttachmentLightbox,
    csatComment,
    csatHoverRating,
    csatRating,
    desktopTicketChatContainerRef,
    docPreview,
    extractTicketFromNotif,
    fetchSupportTickets,
    fetchTicketDetails,
    filteredTickets,
    handleDownloadAttachmentImage,
    handleDownloadDocument,
    handleNavigateToTicketFromNotif,
    handleOpenAppealTicket,
    handleOpenFixItem,
    handleStartOrOpenAppeal,
    handleSubmitCSAT,
    handleUploadSupportAttachment,
    isRealHumanAdminMessage,
    isStartingAppeal,
    isSubmittingCSAT,
    isSubmittingReply,
    isSubmittingTicket,
    isUploadingAttachment,
    loadingTickets,
    markTicketIdRead,
    merchantTicketTextareaRef,
    messagesEndRef,
    newTicketForm,
    openAttachmentLightbox,
    openDocumentPreview,
    playSupportChime,
    readTicketIds,
    readTicketIdsRef,
    selectedTicket,
    setAttachmentLightbox,
    setCsatComment,
    setCsatHoverRating,
    setCsatRating,
    setDocPreview,
    setIsSubmittingReply,
    setIsSubmittingTicket,
    setNewTicketForm,
    setSelectedTicket,
    setShowCreateTicketModal,
    setShowOfficialContactModal,
    setTicketFilter,
    setTicketJumpPage,
    setTicketLimit,
    setTicketNewAttachments,
    setTicketPage,
    setTicketReplyAttachments,
    setTicketReplyText,
    setTicketSearch,
    setTickets,
    showCreateTicketModal,
    showOfficialContactModal,
    supportAttachmentSrc,
    supportCreateIdemRef,
    supportReplyIdemRef,
    suspendedAppealInfo,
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
    unreadTicketsCount,
  };
}
