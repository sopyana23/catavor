import { MerchantPageLoading } from '../../../shared/navigation/MerchantPageBoundary';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  HelpCircle,
  Scale,
  Plus,
  Search,
  MessageSquare,
  Paperclip,
  Send,
  Star,
  Clock,
  ShieldCheck,
  Eye,
  Download,
  Loader,
  FileText,
  X,
  Store,
  RefreshCw,
  Image as ImageIcon,
  Headphones,
  Bot,
  User,
  Tag,
  Check,
  CheckCircle2,
  XCircle
} from 'lucide-react';
import { TabletMasterDetailView } from './TabletMasterDetailView';
import type { DocumentPreviewData } from './DocumentPreviewModal';
const DocumentPreviewModal = React.lazy(() => import('./DocumentPreviewModal').then(m => ({ default: m.DocumentPreviewModal })));
import { TabletOfficialContactModal } from './TabletOfficialContactModal';
import { TabletCustomSelect } from './TabletCustomSelect';
import { useModalBackHandler } from '../utils/navigation';
import { subscribeSharedNotificationStream } from '../../../shared/realtime/sharedNotificationStream';
import { revokeAttachmentBlobUrls, revokeRemovedAttachmentBlobUrls } from '../../../shared/upload/deferredImageUpload';
import {
  SUPPORT_TICKET_CATEGORIES,
  SUPPORT_TICKET_PRIORITIES,
  resolveTicketMessageCount,
  generateSupportIdempotencyKey,
  normalizeSupportMessage,
  normalizeSupportTicket,
} from '../../../shared/support/supportHelpers';
import {
  SharedHelpKnowledgeBase,
  HelpDeflectionSuggestions,
} from '../../../shared/support/SharedHelpKnowledgeBase';
import { CatalogFieldError } from '../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../shared/catalog/catalogFieldValidationStyles';
import {
  focusFieldByKey,
  validateSupportTicketFields,
  type FieldErrors,
} from '../../../shared/validation/commonFormValidation';

export interface TicketAttachment {
  id?: number | string;
  file_url: string;
  storage_key?: string;
  file_name: string;
  file_size?: number;
  file_type?: string;
  blob_url?: string;
  blobUrl?: string;
}

export interface TicketMessage {
  id: string | number;
  sender: 'user' | 'support' | 'agent' | 'system';
  sender_name?: string;
  message: string;
  timestamp?: string;
  created_at?: string;
  read_at?: string | null;
  attachments?: TicketAttachment[];
}

export interface SupportTicket {
  id: string | number;
  ticket_number?: string;
  store_id?: number | null;
  store_slug?: string;
  store?: {
    id: number;
    name: string;
    slug: string;
    plan?: string;
    logo?: string;
  } | null;
  subject: string;
  category: string;
  priority: string;
  status: string;
  appeal_decision?: 'approved' | 'rejected' | '';
  decision_official_reason?: string;
  decided_at?: string | null;
  decided_by?: string;
  resolved_at?: string | null;
  created_at: string;
  updated_at: string;
  last_message_at?: string;
  messages: TicketMessage[];
  unread_count?: number;
  has_unread?: boolean;
  message_count?: number;
  rating?: number;
  rating_comment?: string;
  rated_at?: string;
}

export interface TabletHelpdeskViewProps {
  token: string;
  storeSlug: string;
  settings?: any;
  currentUser?: any;
  userStores?: any[];
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | string) => void;
  onUpdateUnreadCount?: (count: number) => void;
  isNavExpanded?: boolean;
  platformSettings?: Record<string, string>;
  initialSelectedTicketId?: string | number | null;
  initialCreateDraft?: {
    subject: string;
    category: string;
    priority: string;
    message: string;
  } | null;
  onConsumeInitialTicket?: () => void;
  externalSseManaged?: boolean;
}

export const TabletHelpdeskView: React.FC<TabletHelpdeskViewProps> = ({
  token,
  storeSlug,
  settings = {},
  currentUser,
  showToast,
  onUpdateUnreadCount,
  isNavExpanded = false,
  platformSettings,
  initialSelectedTicketId,
  initialCreateDraft,
  onConsumeInitialTicket,
  externalSseManaged = false
}) => {
  // Check dormancy / suspended account mode
  const isSuspendedAccount = settings?.dormancy_status === 'suspended' || settings?.is_suspended;

  // Tickets List & Filtering States
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedTicketId, setSelectedTicketId] = useState<string | number | 'new' | null>(() => {
    if (typeof window !== 'undefined') {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const tParam = urlParams.get('ticket');
        if (tParam) return tParam;
      } catch { }
    }
    return null;
  });

  const [loadingTickets, setLoadingTickets] = useState<boolean>(false);
  const [loadingTicketDetail, setLoadingTicketDetail] = useState<boolean>(false);
  const [ticketDetails, setTicketDetails] = useState<SupportTicket | null>(null);

  const [ticketFilter, setTicketFilter] = useState<'all' | 'active' | 'resolved'>('all');
  const [ticketSearch, setTicketSearch] = useState<string>('');
  const [debouncedTicketSearch, setDebouncedTicketSearch] = useState<string>('');
  const [ticketPage, setTicketPage] = useState<number>(1);
  const [ticketTotalPages, setTicketTotalPages] = useState<number>(1);
  const [, setTicketTotalItems] = useState<number>(0);
  const [ticketLimit] = useState<number>(15);
  const [ticketMetrics, setTicketMetrics] = useState<{ total: number; active: number; resolved: number }>({
    total: 0,
    active: 0,
    resolved: 0
  });

  // Reply Form States
  const [ticketReplyText, setTicketReplyText] = useState<string>('');
  const [ticketReplyAttachments, setTicketReplyAttachments] = useState<TicketAttachment[]>([]);
  const [isSubmittingReply, setIsSubmittingReply] = useState<boolean>(false);

  // Create Ticket Form States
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
  const [ticketNewAttachments, setTicketNewAttachments] = useState<TicketAttachment[]>([]);
  const prevTicketNewAttachmentsRef = useRef<TicketAttachment[]>([]);
  const prevTicketReplyAttachmentsRef = useRef<TicketAttachment[]>([]);
  useEffect(() => {
    revokeRemovedAttachmentBlobUrls(prevTicketNewAttachmentsRef.current, ticketNewAttachments);
    prevTicketNewAttachmentsRef.current = ticketNewAttachments;
  }, [ticketNewAttachments]);
  useEffect(() => {
    revokeRemovedAttachmentBlobUrls(prevTicketReplyAttachmentsRef.current, ticketReplyAttachments);
    prevTicketReplyAttachmentsRef.current = ticketReplyAttachments;
  }, [ticketReplyAttachments]);
  useEffect(() => () => {
    revokeAttachmentBlobUrls(prevTicketNewAttachmentsRef.current);
    revokeAttachmentBlobUrls(prevTicketReplyAttachmentsRef.current);
  }, []);
  const [ticketFieldErrors, setTicketFieldErrors] = useState<FieldErrors<'subject' | 'message'>>({});
  const [isSubmittingTicket, setIsSubmittingTicket] = useState<boolean>(false);
  const [isUploadingAttachment, setIsUploadingAttachment] = useState<boolean>(false);

  // CSAT Rating States
  const [csatRating, setCsatRating] = useState<number>(5);
  const [csatComment, setCsatComment] = useState<string>('');
  const [isSubmittingCSAT, setIsSubmittingCSAT] = useState<boolean>(false);
  const [showOfficialContactModal, setShowOfficialContactModal] = useState<boolean>(false);
  const [confirmCloseTicketOpen, setConfirmCloseTicketOpen] = useState<boolean>(false);
  const [isClosingTicket, setIsClosingTicket] = useState<boolean>(false);

  useModalBackHandler({
    isOpen: confirmCloseTicketOpen,
    onClose: () => {
      if (!isClosingTicket) setConfirmCloseTicketOpen(false);
    },
    modalId: 'tablet-close-ticket-confirm'
  });

  // Document Preview State
  const [docPreview, setDocPreview] = useState<DocumentPreviewData | null>(null);

  const syncTicketUrlParam = useCallback((id: string | number | 'new' | null) => {
    try {
      const url = new URL(window.location.href);
      if (id && id !== 'new') {
        url.searchParams.set('ticket', String(id));
      } else {
        url.searchParams.delete('ticket');
      }
      window.history.pushState({}, '', `${url.pathname}${url.search}`);
    } catch {}
  }, []);

  // References
  const readTicketIdsRef = useRef<Set<string | number>>(new Set());
  const prevTicketMessagesRef = useRef<Record<string, number>>({});
  const isFirstTicketLoadRef = useRef<boolean>(true);
  const isFetchingTicketsRef = useRef<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const selectedTicketIdRef = useRef<string | number | null>(selectedTicketId);
  const showToastRef = useRef(showToast);
  const onUpdateUnreadCountRef = useRef(onUpdateUnreadCount);
  const fetchSupportTicketsRef = useRef<((silent?: boolean, pageToFetch?: number) => void) | null>(null);
  const fetchTicketDetailsRef = useRef<((ticketId: string | number) => void) | null>(null);
  const ticketPageRef = useRef(ticketPage);
  const supportCreateIdemRef = useRef<string>(generateSupportIdempotencyKey('tk'));
  const supportReplyIdemRef = useRef<string>(generateSupportIdempotencyKey('rp'));

  useEffect(() => {
    selectedTicketIdRef.current = selectedTicketId;
  }, [selectedTicketId]);
  useEffect(() => {
    ticketPageRef.current = ticketPage;
  }, [ticketPage]);

  useEffect(() => {
    if (!initialCreateDraft && (initialSelectedTicketId === undefined || initialSelectedTicketId === null)) {
      return;
    }
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      if (initialCreateDraft) {
        setSelectedTicketId('new');
        setNewTicketForm({
          subject: initialCreateDraft.subject,
          category: initialCreateDraft.category,
          priority: initialCreateDraft.priority,
          message: initialCreateDraft.message
        });
        onConsumeInitialTicket?.();
      } else if (initialSelectedTicketId !== undefined && initialSelectedTicketId !== null) {
        setSelectedTicketId(initialSelectedTicketId);
        if (initialSelectedTicketId !== 'new') {
          fetchTicketDetailsRef.current?.(initialSelectedTicketId);
          syncTicketUrlParam(initialSelectedTicketId);
        }
        onConsumeInitialTicket?.();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [initialSelectedTicketId, initialCreateDraft, onConsumeInitialTicket, syncTicketUrlParam]);
  useEffect(() => {
    showToastRef.current = showToast;
  }, [showToast]);
  useEffect(() => {
    onUpdateUnreadCountRef.current = onUpdateUnreadCount;
  }, [onUpdateUnreadCount]);

  // Audio Chime Synthesizer
  const playSupportChime = useCallback(() => {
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
    } catch { }
  }, []);

  // Helper: Auth Headers
  const getAuthHeaders = useCallback(() => ({
    'Accept': 'application/json',
    ...(storeSlug ? { 'X-Store-Slug': storeSlug } : {})
  }), [storeSlug]);

  // Support Attachment URL Helper
  const supportAttachmentSrc = (att: any): string => {
    if (!att) return '';
    if (att.blob_url || att.blobUrl) return att.blob_url || att.blobUrl;
    if (att.id) return `/api/support/attachments/${att.id}`;
    return att.file_url || '';
  };

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedTicketSearch(ticketSearch);
      setTicketPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [ticketSearch]);

  // Reset to page 1 on filter change
  const [prevTicketFilter, setPrevTicketFilter] = useState(ticketFilter);
  if (prevTicketFilter !== ticketFilter) {
    setPrevTicketFilter(ticketFilter);
    setTicketPage(1);
  }

  // Sync CSAT initial values when ticket details change
  const csatSyncKey = ticketDetails
    ? `${ticketDetails.id}:${ticketDetails.rating ?? ''}:${ticketDetails.rating_comment ?? ''}`
    : '';
  const [prevCsatSyncKey, setPrevCsatSyncKey] = useState(csatSyncKey);
  if (prevCsatSyncKey !== csatSyncKey) {
    setPrevCsatSyncKey(csatSyncKey);
    if (ticketDetails) {
      setCsatRating(ticketDetails.rating || 5);
      setCsatComment(ticketDetails.rating_comment || '');
    }
  }

  // Auto-scroll chat to bottom
  useEffect(() => {
    if (ticketDetails?.messages?.length) {
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      }, 120);
    }
  }, [ticketDetails?.id, ticketDetails?.messages?.length]);

  // 1. Fetch tickets list
  const fetchSupportTickets = useCallback(async (silent: boolean = false, pageToFetch: number = ticketPage) => {
    if (!token) return;
    if (isFetchingTicketsRef.current) return;
    isFetchingTicketsRef.current = true;

    try {
      if (!silent) setLoadingTickets(true);
      const queryParams = new URLSearchParams();
      queryParams.set('page', String(pageToFetch));
      queryParams.set('limit', String(ticketLimit));

      if (ticketFilter !== 'all') {
        queryParams.set('status', ticketFilter);
      }
      if (debouncedTicketSearch.trim()) {
        queryParams.set('q', debouncedTicketSearch.trim());
      }
      if (storeSlug) {
        queryParams.set('store_slug', storeSlug);
      }

      const res = await fetch(`/api/support/tickets?${queryParams.toString()}`, {
        headers: getAuthHeaders()
      });

      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          if (json.pagination) {
            setTicketTotalPages(json.pagination.total_pages || 1);
            setTicketTotalItems(json.pagination.total_items || json.data.length);
          }
          if (json.metrics) {
            setTicketMetrics({
              total: Number(json.metrics.total) || 0,
              active: Number(json.metrics.active) || 0,
              resolved: Number(json.metrics.resolved) || 0
            });
          } else if (ticketFilter === 'all' && !debouncedTicketSearch.trim()) {
            const allItems = json.data;
            const act = allItems.filter((t: any) => ['open', 'in_progress', 'waiting_agent', 'waiting_user'].includes(t.status)).length;
            const resCount = allItems.filter((t: any) => ['resolved', 'closed'].includes(t.status)).length;
            setTicketMetrics({
              total: json.pagination?.total_items || allItems.length,
              active: act,
              resolved: resCount
            });
          }

          const mappedTickets: SupportTicket[] = json.data.map((t: any) => {
            const msgs = Array.isArray(t.messages) ? t.messages : [];
            const hasUnreadAgent = msgs.some((m: any) => (m.sender_type === 'agent' || m.sender_type === 'support') && !m.read_at);
            const isViewed = String(selectedTicketIdRef.current) === String(t.id) || readTicketIdsRef.current.has(t.id) || readTicketIdsRef.current.has(String(t.id));
            const unreadCount = isViewed ? 0 : (t.unread_count !== undefined ? t.unread_count : (hasUnreadAgent ? 1 : 0));

            return {
              id: t.id,
              ticket_number: t.ticket_number,
              store_id: t.store_id,
              store_slug: t.store?.slug || t.store_slug,
              store: t.store,
              subject: t.subject,
              category: t.category,
              priority: t.priority,
              status: t.status,
              created_at: new Date(t.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
              updated_at: new Date(t.updated_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
              last_message_at: t.last_message_at ? new Date(t.last_message_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : undefined,
              unread_count: unreadCount,
              has_unread: unreadCount > 0,
              message_count: typeof t.message_count === 'number' ? t.message_count : msgs.length,
              rating: t.rating,
              rating_comment: t.rating_comment,
              rated_at: t.rated_at,
              messages: msgs.map((m: any) => normalizeSupportMessage(m, currentUser?.name || 'Pengelola Profil Katalog'))
            };
          });

          // Detect new incoming CS messages for chime sound
          if (!isFirstTicketLoadRef.current) {
            let hasNewIncoming = false;
            mappedTickets.forEach(t => {
              const prevCount = prevTicketMessagesRef.current[String(t.id)] || 0;
              const curCount = t.messages.length;
              if (curCount > prevCount && prevCount > 0) {
                const newMsgs = t.messages.slice(prevCount);
                if (newMsgs.some(m => m.sender === 'support' || m.sender === 'agent')) {
                  hasNewIncoming = true;
                }
              }
            });
            if (hasNewIncoming) {
              playSupportChime();
              showToastRef.current('Pesan balasan baru dari Tim CS Catavor telah masuk.', 'info');
            }
          }

          const counts: Record<string, number> = {};
          mappedTickets.forEach(t => {
            counts[String(t.id)] = t.messages.length;
          });
          prevTicketMessagesRef.current = counts;
          isFirstTicketLoadRef.current = false;

          setTickets(mappedTickets);

          // Update parent unread count
          const unreadTotal = mappedTickets.filter(t => t.has_unread || (t.unread_count && t.unread_count > 0)).length;
          if (onUpdateUnreadCountRef.current) onUpdateUnreadCountRef.current(unreadTotal);
        }
      }
    } catch (err) {
      console.error('Failed to fetch tablet support tickets:', err);
    } finally {
      isFetchingTicketsRef.current = false;
      if (!silent) setLoadingTickets(false);
    }
  }, [token, ticketPage, ticketLimit, ticketFilter, debouncedTicketSearch, storeSlug, getAuthHeaders, currentUser?.name, playSupportChime]);

  // 2. Fetch single ticket detail
  const fetchTicketDetails = useCallback(async (ticketId: string | number) => {
    if (!token || !ticketId || ticketId === 'new') return;
    setLoadingTicketDetail(true);

    try {
      const res = await fetch(`/api/support/tickets/${ticketId}`, {
        headers: getAuthHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const t = json.data.ticket || json.data;
          const msgList = Array.isArray(json.data.messages) ? json.data.messages : (Array.isArray(t.messages) ? t.messages : []);

          const mapped: SupportTicket = {
            id: t.id,
            ticket_number: t.ticket_number,
            store_id: t.store_id,
            store_slug: t.store?.slug || t.store_slug,
            store: t.store,
            subject: t.subject,
            category: t.category,
            priority: t.priority,
            status: t.status,
            created_at: new Date(t.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
            updated_at: new Date(t.updated_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
            unread_count: 0,
            has_unread: false,
            rating: t.rating,
            rating_comment: t.rating_comment,
            rated_at: t.rated_at,
            messages: msgList.map((m: any) => normalizeSupportMessage(m, currentUser?.name || 'Pengelola Profil Katalog'))
          };

          setTicketDetails(mapped);
          readTicketIdsRef.current.add(ticketId);
          readTicketIdsRef.current.add(String(ticketId));
          readTicketIdsRef.current.add(t.id);

          // Mark read on backend
          fetch(`/api/support/tickets/${ticketId}/mark-read`, {
            method: 'POST',
            headers: getAuthHeaders()
          }).catch(() => { });

          // Clear unread in list
          setTickets(prev => prev.map(item => String(item.id) === String(ticketId) ? { ...item, unread_count: 0, has_unread: false } : item));
        }
      }
    } catch (err) {
      console.error('Failed to load ticket detail:', err);
    } finally {
      setLoadingTicketDetail(false);
    }
  }, [token, getAuthHeaders, currentUser?.name]);

  // Initial and reactive fetch
  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void fetchSupportTickets();
    });
    return () => {
      cancelled = true;
    };
  }, [fetchSupportTickets]);

  // Clear stale details synchronously on deselect
  const [prevSelectedTicketIdForClear, setPrevSelectedTicketIdForClear] = useState(selectedTicketId);
  if (prevSelectedTicketIdForClear !== selectedTicketId) {
    setPrevSelectedTicketIdForClear(selectedTicketId);
    if (selectedTicketId === null) {
      setTicketDetails(null);
    }
  }

  // Auto-fetch detail when selection changes
  useEffect(() => {
    if (!selectedTicketId || selectedTicketId === 'new') return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void fetchTicketDetails(selectedTicketId);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedTicketId, fetchTicketDetails]);

  useEffect(() => {
    fetchSupportTicketsRef.current = fetchSupportTickets;
  }, [fetchSupportTickets]);

  useEffect(() => {
    fetchTicketDetailsRef.current = fetchTicketDetails;
  }, [fetchTicketDetails]);

  // Background polling (every 45s) + Real-Time SSE listener (delegated to parent SSE when externalSseManaged=true)
  useEffect(() => {
    if (!token) return;
    let unsubscribeStream: (() => void) | null = null;

    const handleTicketEventPayload = (payload: any) => {
      const ev = payload?.event;
      const tk = payload?.ticket;
      if (ev === 'ticket_reply_from_staff' || ev === 'ticket_status_updated') {
        fetchSupportTicketsRef.current?.(true, ticketPageRef.current);
        const activeId = selectedTicketIdRef.current;
        if (activeId && activeId !== 'new' && (!tk?.ticket_id || String(tk.ticket_id) === String(activeId) || tk.ticket_number === activeId)) {
          fetchTicketDetailsRef.current?.(activeId);
        }
      }
    };

    const onExternalTicketEvent = (evt: Event) => {
      const customEvt = evt as CustomEvent<any>;
      if (customEvt?.detail) {
        handleTicketEventPayload(customEvt.detail);
      }
    };

    if (externalSseManaged) {
      window.addEventListener('catavor:tablet-ticket-event', onExternalTicketEvent);
    } else {
      unsubscribeStream = subscribeSharedNotificationStream({
        slug: storeSlug,
        onMessage: (_raw, payload) => {
          handleTicketEventPayload(payload);
        },
      });
    }

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const activeId = selectedTicketIdRef.current;
      if (activeId && activeId !== 'new') {
        fetchTicketDetailsRef.current?.(activeId);
      }
      fetchSupportTicketsRef.current?.(true, ticketPageRef.current);
    }, 45000);

    return () => {
      window.removeEventListener('catavor:tablet-ticket-event', onExternalTicketEvent);
      clearInterval(interval);
      unsubscribeStream?.();
    };
  }, [token, storeSlug, externalSseManaged]);

  // 3. Handle File Upload (Screenshots & PDF)
  const handleUploadAttachment = async (files: FileList | null, isReply: boolean = false) => {
    if (!files || files.length === 0) return;
    const currentList = isReply ? ticketReplyAttachments : ticketNewAttachments;

    if (currentList.length + files.length > 5) {
      showToast('Maksimum 5 file lampiran berkas/screenshot.', 'error');
      return;
    }

    setIsUploadingAttachment(true);
    try {
      const uploaded: TicketAttachment[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (file.size > 10 * 1024 * 1024) {
          showToast(`File ${file.name} melebihi batas 10MB.`, 'error');
          continue;
        }

        const formData = new FormData();
        formData.append('image', file);
        formData.append('category', 'support');

        const res = await fetch('/api/storage/upload?category=support', {
          method: 'POST',
          credentials: 'include',
          headers: storeSlug ? { 'X-Store-Slug': storeSlug } : {},
          body: formData
        });

        const data = await res.json();
        if (res.ok && data.success) {
          const lower = (file.name || '').toLowerCase();
          let detectedType = file.type || '';
          if (!detectedType) {
            if (lower.endsWith('.pdf')) detectedType = 'application/pdf';
            else if (lower.endsWith('.png')) detectedType = 'image/png';
            else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) detectedType = 'image/jpeg';
            else if (lower.endsWith('.webp')) detectedType = 'image/webp';
            else detectedType = 'application/octet-stream';
          }

          const localBlobUrl = URL.createObjectURL(file);
          uploaded.push({
            file_url: data.file_url || data.url || localBlobUrl,
            storage_key: data.key || data.storage_key || '',
            file_name: file.name,
            file_size: file.size,
            file_type: detectedType,
            blob_url: localBlobUrl
          });
        } else {
          showToast(data.message || `Gagal mengunggah ${file.name}`, 'error');
        }
      }

      if (uploaded.length > 0) {
        if (isReply) {
          setTicketReplyAttachments(prev => [...prev, ...uploaded]);
        } else {
          setTicketNewAttachments(prev => [...prev, ...uploaded]);
        }
        showToast(`${uploaded.length} berkas berhasil dilampirkan.`);
      }
    } catch {
      showToast('Koneksi terputus saat mengunggah lampiran.', 'error');
    } finally {
      setIsUploadingAttachment(false);
    }
  };

  // 4. Handle Create Ticket
  const handleCreateTicketSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalSubject = (isSuspendedAccount && !newTicketForm.subject.trim())
      ? `Banding Kepatuhan: Peninjauan Pembekuan Profil Katalog (${settings?.store_title || storeSlug || 'Katalog'})`
      : newTicketForm.subject.trim();

    const finalMessage = (isSuspendedAccount && !newTicketForm.message.trim())
      ? `Halo Tim Kepatuhan & Bantuan Platform Catavor,\n\nSaya selaku pengelola profil katalog mengajukan permohonan peninjauan kembali atas penangguhan/pembekuan pada profil katalog kami:\n- Nama Profil Katalog: ${settings?.store_title || '-'}\n- Status Terdeteksi: ${settings?.dormancy_status || 'suspended'}\n\nKami siap memberikan bukti kepatuhan atau melakukan perbaikan katalog yang diperlukan sesuai panduan komunitas platform.\n\nTerima kasih atas perhatian dan dukungannya.`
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
      const res = await fetch('/api/support/tickets', {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
          'Idempotency-Key': supportCreateIdemRef.current,
        },
        body: JSON.stringify({
          store_slug: storeSlug || undefined,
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
        const normalizedCreated = normalizeSupportTicket(data.data, currentUser?.name || 'Pengelola Profil Katalog', { isViewed: true });
        showToast(isSuspendedAccount ? 'Permohonan banding kepatuhan berhasil dikirim!' : 'Tiket bantuan berhasil diajukan!');
        setNewTicketForm({ subject: '', category: 'technical', priority: 'medium', message: '' });
        setTicketNewAttachments([]);
        setTickets(prev => [normalizedCreated, ...prev.filter(t => t.id !== normalizedCreated.id)]);
        setTicketDetails(normalizedCreated);
        setSelectedTicketId(normalizedCreated.id);
        fetchSupportTickets();
      } else {
        showToast(data.message || 'Gagal mengajukan tiket bantuan.', 'error');
      }
    } catch {
      showToast('Terjadi kesalahan jaringan saat mengajukan tiket.', 'error');
    } finally {
      setIsSubmittingTicket(false);
    }
  };

  // 5. Handle Send Reply
  const handleSendReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketDetails?.id || (!ticketReplyText.trim() && ticketReplyAttachments.length === 0)) return;

    setIsSubmittingReply(true);
    try {
      const res = await fetch(`/api/support/tickets/${ticketDetails.id}/reply`, {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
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
        setTicketReplyText('');
        setTicketReplyAttachments([]);
        showToast('Balasan tiket Anda berhasil dikirim.');
        fetchTicketDetails(ticketDetails.id);
        fetchSupportTickets(true);
      } else {
        showToast(data.message || 'Gagal mengirim balasan tiket.', 'error');
      }
    } catch {
      showToast('Koneksi terputus. Gagal mengirim balasan tiket.', 'error');
    } finally {
      setIsSubmittingReply(false);
    }
  };

  // 6. Handle CSAT Rating
  const handleRatingSubmit = async () => {
    if (!ticketDetails?.id) return;
    setIsSubmittingCSAT(true);

    try {
      const res = await fetch(`/api/support/tickets/${ticketDetails.id}/rating`, {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          rating: csatRating,
          comment: csatComment.trim()
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        showToast('Terima kasih! Ulasan kepuasan Anda berhasil disimpan.');
        setTicketDetails(prev => prev ? { ...prev, rating: csatRating, rating_comment: csatComment.trim(), rated_at: new Date().toISOString() } : null);
        fetchSupportTickets(true);
      } else {
        showToast(data.message || 'Gagal menyimpan ulasan CSAT.', 'error');
      }
    } catch {
      showToast('Koneksi terputus. Gagal menyimpan ulasan.', 'error');
    } finally {
      setIsSubmittingCSAT(false);
    }
  };

  // Handle Download Document (PDF or Images with Auth Token)
  const handleDownloadAttachment = async (att: any, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!att) return;
    const isImage = (att.file_type && att.file_type.startsWith('image/')) ||
      /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_name || '') ||
      /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_url || '');
    const fileName = att.file_name || (isImage ? 'Lampiran_Gambar.jpg' : 'Dokumen.pdf');

    try {
      const targetUrl = att.id ? `/api/support/attachments/${att.id}?download=1` : att.file_url;
      const res = await fetch(targetUrl, {
        credentials: 'include'
      });
      if (res.ok) {
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
        return;
      }
    } catch (err) {
      console.warn('Tablet direct download blob error, falling back:', err);
    }

    const link = document.createElement('a');
    link.href = att.id ? `/api/support/attachments/${att.id}?download=1` : att.file_url;
    link.download = fileName;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const openDocumentPreview = (att: any) => {
    if (!att) return;
    const isImage = (att.file_type && att.file_type.startsWith('image/')) ||
      /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_name || '') ||
      /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_url || '');
    const isPdf = (att.file_type || '').includes('pdf') ||
      (att.file_name || '').toLowerCase().endsWith('.pdf') ||
      (att.file_url || '').toLowerCase().endsWith('.pdf');

    setDocPreview({
      isOpen: true,
      id: att.id,
      url: supportAttachmentSrc(att),
      blobUrl: att.blob_url || att.blobUrl,
      fileName: att.file_name || (isPdf ? 'Dokumen.pdf' : isImage ? 'Lampiran_Gambar.jpg' : 'Berkas_Lampiran'),
      fileSize: att.file_size,
      fileType: att.file_type || (isPdf ? 'application/pdf' : isImage ? 'image/jpeg' : 'application/octet-stream')
    });
  };

  const getTicketCategoryMeta = (val?: string) => {
    const c = (val || 'general').toLowerCase();
    switch (c) {
      case 'compliance':
      case 'suspension':
      case 'appeal':
        return {
          label: 'Banding Kepatuhan & Akun',
          bg: 'rgba(239, 68, 68, 0.12)',
          color: 'var(--status-danger-text, #b91c1c)',
          border: '1px solid rgba(239, 68, 68, 0.3)'
        };
      case 'billing':
      case 'payment':
        return {
          label: 'Pembayaran & Paket Pro',
          bg: 'rgba(16, 185, 129, 0.12)',
          color: 'var(--status-success-text, #047857)',
          border: '1px solid rgba(16, 185, 129, 0.3)'
        };
      case 'technical':
        return {
          label: 'Kendala Teknis & Fitur',
          bg: 'rgba(99, 102, 241, 0.12)',
          color: 'var(--status-accent-text, #6d28d9)',
          border: '1px solid rgba(99, 102, 241, 0.3)'
        };
      case 'catalog_help':
      case 'catalog':
        return {
          label: 'Bantuan Pengelolaan Katalog',
          bg: 'rgba(245, 158, 11, 0.12)',
          color: 'var(--status-warning-text, #b45309)',
          border: '1px solid rgba(245, 158, 11, 0.3)'
        };
      case 'account':
        return {
          label: 'Kendala Akun & Profil',
          bg: 'rgba(236, 72, 153, 0.12)',
          color: 'var(--status-danger-text, #b91c1c)',
          border: '1px solid rgba(236, 72, 153, 0.3)'
        };
      case 'general':
      default:
        return {
          label: 'Pertanyaan Umum',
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
          color: '#ef4444',
          bg: 'rgba(239, 68, 68, 0.12)',
          border: 'rgba(239, 68, 68, 0.28)'
        };
      case 'high':
        return {
          label: 'Tinggi',
          color: '#ea580c',
          bg: 'rgba(249, 115, 22, 0.12)',
          border: 'rgba(249, 115, 22, 0.28)'
        };
      case 'low':
        return {
          label: 'Rendah',
          color: '#64748b',
          bg: 'rgba(100, 116, 139, 0.1)',
          border: 'rgba(100, 116, 139, 0.22)'
        };
      case 'medium':
      default:
        return {
          label: 'Sedang',
          color: '#0284c7',
          bg: 'rgba(2, 132, 199, 0.1)',
          border: 'rgba(2, 132, 199, 0.22)'
        };
    }
  };

  const getTicketStatusBadge = (status?: string, appealDecision?: string) => {
    const s = (status || 'open').toLowerCase();
    if ((s === 'resolved' || s === 'closed') && appealDecision === 'rejected') {
      return {
        label: 'Ditolak',
        isDone: true,
        isRejected: true,
        color: '#e11d48',
        bg: 'rgba(225, 29, 72, 0.12)',
        border: 'rgba(225, 29, 72, 0.3)'
      };
    }
    switch (s) {
      case 'resolved':
      case 'closed':
        return {
          label: appealDecision === 'approved' ? 'Banding Diterima' : 'Selesai',
          isDone: true,
          isRejected: false,
          color: '#10b981',
          bg: 'rgba(16, 185, 129, 0.12)',
          border: 'rgba(16, 185, 129, 0.28)'
        };
      case 'in_progress':
        return {
          label: 'Sedang Diproses',
          isDone: false,
          color: '#f59e0b',
          bg: 'rgba(245, 158, 11, 0.12)',
          border: 'rgba(245, 158, 11, 0.28)'
        };
      case 'waiting_agent':
        return {
          label: 'Menunggu CS',
          isDone: false,
          color: '#8b5cf6',
          bg: 'rgba(139, 92, 246, 0.12)',
          border: 'rgba(139, 92, 246, 0.28)'
        };
      case 'waiting_user':
        return {
          label: 'Menunggu Balasan Anda',
          isDone: false,
          color: '#ec4899',
          bg: 'rgba(236, 72, 153, 0.12)',
          border: 'rgba(236, 72, 153, 0.28)'
        };
      case 'open':
      default:
        return {
          label: 'Tiket Terbuka',
          isDone: false,
          color: '#0284c7',
          bg: 'rgba(2, 132, 199, 0.12)',
          border: 'rgba(2, 132, 199, 0.28)'
        };
    }
  };

  // Check latest appeal on current suspension episode (preserve rejected history)
  const activeAppeal = isSuspendedAccount ? tickets.find(t => {
    const cat = (t.category || '').toLowerCase();
    return cat === 'appeal' || cat === 'compliance' || (t.subject || '').toLowerCase().includes('banding') || (t.subject || '').toLowerCase().includes('suspend');
  }) : null;
  const isActiveAppealOpen = Boolean(activeAppeal && activeAppeal.status !== 'resolved' && activeAppeal.status !== 'closed');
  const isActiveAppealRejected = Boolean(activeAppeal && (activeAppeal.status === 'resolved' || activeAppeal.status === 'closed') && activeAppeal.appeal_decision === 'rejected');

  if (loadingTickets && tickets.length === 0 && ticketPage === 1 && ticketFilter === 'all' &&
      !ticketSearch && !(selectedTicketId)) {
    return <MerchantPageLoading />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, height: '100%', width: '100%', overflow: 'hidden' }}>

      {/* ===================================================================
          1. TOP TABLET STATS BANNER
          =================================================================== */}
      <div style={{
        padding: '1.15rem 1.5rem',
        borderBottom: '1px solid var(--border-light)',
        backgroundColor: 'var(--bg-card)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.85rem',
        flexShrink: 0
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '0.75rem',
            backgroundColor: isSuspendedAccount ? 'rgba(239, 68, 68, 0.12)' : 'var(--primary-glow)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: isSuspendedAccount ? '#ef4444' : 'var(--primary)',
            border: '1px solid var(--border-light)',
            flexShrink: 0
          }}>
            {isSuspendedAccount ? <Scale size={22} /> : <HelpCircle size={22} />}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                {isSuspendedAccount ? 'Pusat Banding Kepatuhan & Tiket' : 'Pusat Bantuan & Tiket CS'}
              </h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.15rem 0.55rem',
                  borderRadius: '9999px',
                  backgroundColor: 'var(--bg-deep)',
                  border: '1px solid var(--border-light)',
                  fontSize: '0.72rem',
                  color: 'var(--text-secondary)',
                  fontWeight: 600
                }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--primary)' }} />
                  {ticketMetrics.total || tickets.length} Total
                </span>
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.15rem 0.55rem',
                  borderRadius: '9999px',
                  backgroundColor: 'rgba(245, 158, 11, 0.12)',
                  border: '1px solid rgba(245, 158, 11, 0.35)',
                  fontSize: '0.72rem',
                  color: 'var(--status-warning-text, #b45309)',
                  fontWeight: 600
                }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--status-warning-text, #b45309)' }} />
                  {ticketMetrics.active || tickets.filter(t => ['open', 'in_progress', 'waiting_agent', 'waiting_user'].includes(t.status)).length} Aktif
                </span>
              </div>
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0.15rem 0 0 0', lineHeight: 1.3 }}>
              {isSuspendedAccount ? 'Layanan Klarifikasi dan Pemulihan Akun Profil Katalog' : 'Layanan Bantuan & Monitoring Kendala Pengelolaan Katalog'}
            </p>
          </div>
        </div>

        {/* Right Action Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexShrink: 0 }}>
          {/* Official Contact Trigger Button (Tablet) */}
          <button
            type="button"
            onClick={() => setShowOfficialContactModal(true)}
            style={{
              minHeight: '44px',
              padding: '0.45rem 1rem',
              borderRadius: '0.65rem',
              backgroundColor: 'var(--bg-deep)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-light)',
              fontWeight: 700,
              fontSize: '0.82rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            <Headphones size={16} color="var(--primary)" />
            <span>Kontak Resmi</span>
          </button>

          {/* Create Ticket Action */}
          {!(isSuspendedAccount && isActiveAppealOpen) ? (
            <button
              type="button"
              onClick={() => {
                if (isSuspendedAccount) {
                  setNewTicketForm({
                    subject: `Banding Kepatuhan: Peninjauan Pembekuan Profil Katalog (${settings?.store_title || storeSlug || 'Katalog'})`,
                    category: 'compliance',
                    priority: 'high',
                    message: `Halo Tim Kepatuhan & Bantuan Platform Catavor,\n\nSaya selaku pengelola profil katalog mengajukan permohonan peninjauan kembali atas penangguhan/pembekuan pada profil katalog kami:\n- Nama Profil Katalog: ${settings?.store_title || '-'}\n- Status Terdeteksi: ${settings?.dormancy_status || 'suspended'}\n\nKami siap memberikan bukti kepatuhan atau melakukan perbaikan katalog yang diperlukan sesuai panduan komunitas platform.\n\nTerima kasih atas perhatian dan dukungannya.`
                  });
                }
                syncTicketUrlParam(null);
                setSelectedTicketId('new');
              }}
              style={{
                minHeight: '44px',
                padding: '0.45rem 1.15rem',
                borderRadius: '0.65rem',
                backgroundColor: 'var(--primary)',
                color: 'var(--on-primary, #ffffff)',
                border: 'none',
                fontWeight: 700,
                fontSize: '0.82rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                cursor: 'pointer',
                boxShadow: '0 4px 14px var(--primary-glow)',
                transition: 'all 0.15s ease'
              }}
            >
              {isSuspendedAccount ? <Scale size={16} /> : <Plus size={16} />}
              <span>{isSuspendedAccount ? 'Ajukan Banding Baru' : 'Buat Tiket Baru'}</span>
            </button>
          ) : (
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.45rem 0.9rem',
              borderRadius: '0.65rem',
              backgroundColor: isActiveAppealRejected ? 'rgba(225, 29, 72, 0.12)' : 'rgba(245, 158, 11, 0.12)',
              border: `1px solid ${isActiveAppealRejected ? 'rgba(225, 29, 72, 0.35)' : 'rgba(245, 158, 11, 0.35)'}`,
              color: isActiveAppealRejected ? '#e11d48' : '#f59e0b',
              fontSize: '0.78rem',
              fontWeight: 700
            }}>
              <Clock size={15} />
              <span>Banding Aktif (#{activeAppeal?.ticket_number || activeAppeal?.id})</span>
            </div>
          )}
        </div>
      </div>

      {!isSuspendedAccount && (
        <div style={{ flexShrink: 0 }}>
          <SharedHelpKnowledgeBase
            formFactor="tablet"
            onOpenCreateTicket={(prefill) => {
              if (prefill) {
                setNewTicketForm((prev) => ({
                  ...prev,
                  subject: prev.subject || `Tanya seputar: ${prefill}`,
                }));
              }
              supportCreateIdemRef.current = generateSupportIdempotencyKey('tk');
              syncTicketUrlParam(null);
              setSelectedTicketId('new');
            }}
          />
        </div>
      )}

      {/* ===================================================================
          2. MASTER-DETAIL SPLIT VIEW (ADAPTIF ERGONOMI TABLET)
          =================================================================== */}
      <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <TabletMasterDetailView
          title="Pusat Bantuan & Tiket"
          subtitle={`${tickets.length} riwayat tiket`}
          hideHeaderTitle={true}
          selectedId={selectedTicketId}
          onClearSelection={() => {
            setSelectedTicketId(null);
            setTicketDetails(null);
            syncTicketUrlParam(null);
          }}
          emptyDetailMessage="Pilih salah satu tiket dari daftar untuk melihat percakapan atau klik 'Buat Tiket Baru' di bagian atas."
          isSidebarExpanded={isNavExpanded}
          masterPane={
            <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', padding: '0.85rem', gap: '0.65rem' }}>

              {/* Search input with clear button */}
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  aria-label="Cari ID atau judul tiket bantuan"
                  placeholder="Cari ID atau judul tiket..."
                  value={ticketSearch}
                  onChange={(e) => setTicketSearch(e.target.value)}
                  style={{
                    width: '100%',
                    height: '44px',
                    minHeight: '44px',
                    paddingLeft: '2.25rem',
                    paddingRight: ticketSearch ? '2rem' : '0.75rem',
                    borderRadius: '0.6rem',
                    border: '1px solid var(--border-light)',
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--text-primary)',
                    fontSize: '0.8rem',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
                <Search size={15} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                {ticketSearch && (
                  <button
                    type="button"
                    onClick={() => setTicketSearch('')}
                    aria-label="Hapus pencarian tiket"
                    style={{ position: 'absolute', right: '0.35rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: '36px', minHeight: '36px' }}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>


              {/* Status Filter Tabs */}
              <div style={{ display: 'flex', gap: '0.25rem', background: 'var(--bg-card)', padding: '0.25rem', borderRadius: '0.55rem', border: '1px solid var(--border-light)' }}>
                {(['all', 'active', 'resolved'] as const).map(tab => {
                  const label = tab === 'all' ? `Semua (${ticketMetrics.total || tickets.length})` : tab === 'active' ? `Aktif (${ticketMetrics.active})` : `Selesai (${ticketMetrics.resolved})`;
                  const isSelected = ticketFilter === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setTicketFilter(tab)}
                      style={{
                        flex: 1,
                        minHeight: '44px',
                        padding: '0.25rem 0.4rem',
                        borderRadius: '0.45rem',
                        border: 'none',
                        fontSize: '0.73rem',
                        fontWeight: 700,
                        backgroundColor: isSelected ? 'var(--primary)' : 'transparent',
                        color: isSelected ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* Tickets List */}
              <div style={{ flex: 1, overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', display: 'flex', flexDirection: 'column', gap: '0.55rem', minHeight: 0 }}>
                {loadingTickets ? (
                  <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                    <Loader size={22} className="animate-spin" style={{ margin: '0 auto 0.5rem auto' }} />
                    Memuat daftar tiket...
                  </div>
                ) : tickets.length === 0 ? (
                  <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                    <MessageSquare size={30} style={{ opacity: 0.35, marginBottom: '0.5rem' }} />
                    <p style={{ fontSize: '0.82rem', margin: 0 }}>Belum ada tiket bantuan yang diajukan.</p>
                  </div>
                ) : (
                  tickets.map(tk => {
                    const isSelected = String(selectedTicketId) === String(tk.id) || (tk.ticket_number && String(selectedTicketId) === String(tk.ticket_number));
                    const isResolved = ['resolved', 'closed'].includes(tk.status);
                    const isRejectedCard = isResolved && tk.appeal_decision === 'rejected';
                    const isWaitingUser = tk.status === 'waiting_user';
                    const hasUnread = Boolean(tk.has_unread || (tk.unread_count && tk.unread_count > 0));
                    const lastMsg = tk.messages && tk.messages.length > 0 ? tk.messages[tk.messages.length - 1] : null;

                    return (
                      <div
                        key={tk.id}
                        onClick={() => {
                          setSelectedTicketId(tk.id);
                          syncTicketUrlParam(tk.id);
                          readTicketIdsRef.current.add(tk.id);
                          readTicketIdsRef.current.add(String(tk.id));
                          setTickets(prev => prev.map(t => String(t.id) === String(tk.id) ? { ...t, unread_count: 0, has_unread: false } : t));
                        }}
                        style={{
                          padding: '0.85rem',
                          borderRadius: '0.75rem',
                          backgroundColor: isSelected ? 'rgba(30, 58, 138, 0.12)' : 'var(--bg-card)',
                          border: isSelected ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                          borderLeft: hasUnread ? '3.5px solid #ef4444' : (isSelected ? '1.5px solid var(--primary)' : '1px solid var(--border-light)'),
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.4rem',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        {/* Card Header: ID, Priority, Status */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
                          <span style={{ fontSize: '0.72rem', fontFamily: 'monospace', fontWeight: 800, color: 'var(--text-muted)' }}>
                            #{tk.ticket_number || tk.id}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            {hasUnread && (
                              <span style={{
                                fontSize: '0.66rem',
                                fontWeight: 800,
                                padding: '0.1rem 0.45rem',
                                borderRadius: '999px',
                                backgroundColor: '#dc2626',
                                color: '#ffffff'
                              }}>
                                Baru
                              </span>
                            )}
                            <span style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              padding: '0.12rem 0.5rem',
                              borderRadius: '999px',
                              backgroundColor: isRejectedCard ? 'rgba(225, 29, 72, 0.12)' : isResolved ? 'rgba(16, 185, 129, 0.12)' : isWaitingUser ? 'rgba(239, 68, 68, 0.12)' : 'rgba(245, 158, 11, 0.12)',
                              color: isRejectedCard ? '#be123c' : isResolved ? 'var(--status-success-text, #047857)' : isWaitingUser ? 'var(--status-danger-text, #b91c1c)' : 'var(--status-warning-text, #b45309)'
                            }}>
                              {isRejectedCard ? 'Ditolak' : isResolved ? 'Selesai' : isWaitingUser ? 'Perlu Respon' : 'Dalam Proses'}
                            </span>
                          </div>
                        </div>

                        {/* Subject */}
                        <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.35 }}>
                          {tk.subject}
                        </div>

                        {/* Snippet & Date */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.1rem', gap: '0.35rem' }}>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, minWidth: 0 }}>
                            {lastMsg ? `${lastMsg.sender_name}: ${lastMsg.message}` : (tk.category || 'Teknis')}
                          </span>
                          <span style={{ flexShrink: 0, whiteSpace: 'nowrap', fontWeight: 600 }}>
                            {resolveTicketMessageCount(tk)} pesan • {tk.last_message_at || tk.updated_at || tk.created_at}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Master Pagination Controls */}
              {ticketTotalPages > 1 && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingTop: '0.5rem',
                  borderTop: '1px solid var(--border-light)',
                  fontSize: '0.76rem',
                  flexShrink: 0
                }}>
                  <button
                    type="button"
                    disabled={ticketPage <= 1 || loadingTickets}
                    onClick={() => setTicketPage(prev => Math.max(1, prev - 1))}
                    style={{
                      minHeight: '44px',
                      padding: '0.35rem 0.75rem',
                      borderRadius: '0.5rem',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-card)',
                      color: ticketPage <= 1 ? 'var(--text-muted)' : 'var(--text-primary)',
                      cursor: ticketPage <= 1 ? 'not-allowed' : 'pointer',
                      fontWeight: 700
                    }}
                  >
                    &larr; Sebelumnya
                  </button>
                  <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>
                    Hal {ticketPage} / {ticketTotalPages}
                  </span>
                  <button
                    type="button"
                    disabled={ticketPage >= ticketTotalPages || loadingTickets}
                    onClick={() => setTicketPage(prev => Math.min(ticketTotalPages, prev + 1))}
                    style={{
                      minHeight: '44px',
                      padding: '0.35rem 0.75rem',
                      borderRadius: '0.5rem',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-card)',
                      color: ticketPage >= ticketTotalPages ? 'var(--text-muted)' : 'var(--text-primary)',
                      cursor: ticketPage >= ticketTotalPages ? 'not-allowed' : 'pointer',
                      fontWeight: 700
                    }}
                  >
                    Selanjutnya &rarr;
                  </button>
                </div>
              )}
            </div>
          }
          detailPane={
            selectedTicketId === 'new' ? (
              /* ===================================================================
                 VIEW: CREATE NEW TICKET FORM
                 =================================================================== */
              <div style={{ padding: '1.75rem', maxWidth: '640px', width: '100%', boxSizing: 'border-box' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '0.75rem' }}>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
                    {isSuspendedAccount ? (
                      <>
                        <Scale size={20} color="var(--primary)" />
                        Formulir Banding Kepatuhan
                      </>
                    ) : (
                      <>
                        <Plus size={20} color="var(--primary)" />
                        Ajukan Tiket Bantuan CS
                      </>
                    )}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSelectedTicketId(null)}
                    style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0.35rem' }}
                  >
                    <X size={20} />
                  </button>
                </div>

                <form noValidate onSubmit={handleCreateTicketSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
                  <div data-field-key="ticket_subject">
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.4rem', color: 'var(--text-secondary)' }}>
                      SUBJEK KENDALA *
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Kendala Verifikasi Pembayaran Upgrade Paket"
                      value={isSuspendedAccount ? (newTicketForm.subject || `Banding Kepatuhan: Peninjauan Pembekuan Profil Katalog (${settings?.store_title || storeSlug || 'Katalog'})`) : newTicketForm.subject}
                      readOnly={isSuspendedAccount}
                      onChange={(e) => {
                        if (!isSuspendedAccount) {
                          setNewTicketForm({ ...newTicketForm, subject: e.target.value });
                          if (ticketFieldErrors.subject) setTicketFieldErrors(prev => ({ ...prev, subject: undefined }));
                        }
                      }}
                      style={{
                        width: '100%',
                        minHeight: '44px',
                        padding: '0.65rem 0.85rem',
                        borderRadius: '0.6rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: isSuspendedAccount ? 'var(--bg-deep)' : 'var(--bg-card)',
                        color: 'var(--text-primary)',
                        fontSize: '0.86rem',
                        outline: 'none',
                        boxSizing: 'border-box',
                        ...catalogInvalidInputStyle(ticketFieldErrors.subject)
                      }}
                    />
                    <CatalogFieldError message={ticketFieldErrors.subject} />
                    {!isSuspendedAccount && (
                      <div style={{ marginTop: '0.55rem' }}>
                        <HelpDeflectionSuggestions subject={newTicketForm.subject} formFactor="tablet" />
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.4rem', color: 'var(--text-secondary)' }}>
                        KATEGORI BANTUAN
                      </label>
                      <TabletCustomSelect
                        value={isSuspendedAccount ? 'compliance' : newTicketForm.category}
                        onChange={(val) => setNewTicketForm({ ...newTicketForm, category: val })}
                        disabled={isSuspendedAccount}
                        options={SUPPORT_TICKET_CATEGORIES.map((opt) => ({ value: opt.value, label: opt.label }))}
                        triggerStyle={{ minHeight: '44px' }}
                        ariaLabel="Kategori Bantuan"
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.4rem', color: 'var(--text-secondary)' }}>
                        TINGKAT URGENSI
                      </label>
                      <TabletCustomSelect
                        value={isSuspendedAccount ? 'high' : newTicketForm.priority}
                        onChange={(val) => setNewTicketForm({ ...newTicketForm, priority: val })}
                        disabled={isSuspendedAccount}
                        options={SUPPORT_TICKET_PRIORITIES.map((opt) => ({ value: opt.value, label: opt.label }))}
                        triggerStyle={{ minHeight: '44px' }}
                        ariaLabel="Tingkat Urgensi"
                      />
                    </div>
                  </div>

                  <div data-field-key="ticket_message">
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.4rem', color: 'var(--text-secondary)' }}>
                      RINCIAN KENDALA *
                    </label>
                    <textarea
                      rows={5}
                      placeholder="Jelaskan secara mendetail kronologi atau kendala yang dialami..."
                      value={newTicketForm.message}
                      onChange={(e) => {
                        setNewTicketForm({ ...newTicketForm, message: e.target.value });
                        if (ticketFieldErrors.message) setTicketFieldErrors(prev => ({ ...prev, message: undefined }));
                      }}
                      style={{
                        width: '100%',
                        padding: '0.75rem',
                        borderRadius: '0.6rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--text-primary)',
                        fontSize: '0.86rem',
                        outline: 'none',
                        resize: 'vertical',
                        lineHeight: 1.5,
                        boxSizing: 'border-box',
                        ...catalogInvalidInputStyle(ticketFieldErrors.message)
                      }}
                    />
                    <CatalogFieldError message={ticketFieldErrors.message} />
                  </div>

                  {/* Attachment Manager */}
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', margin: 0 }}>
                        LAMPIRAN BUKTI / SCREENSHOT (OPSIONAL)
                      </label>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        {ticketNewAttachments.length}/5 file
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.65rem' }}>
                      {ticketNewAttachments.map((att, idx) => (
                        <div
                          key={idx}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            padding: '0.35rem 0.65rem',
                            borderRadius: '0.5rem',
                            backgroundColor: 'var(--bg-deep)',
                            border: '1px solid var(--border-light)',
                            fontSize: '0.76rem',
                            color: 'var(--text-primary)'
                          }}
                        >
                          <FileText size={14} color="var(--primary)" />
                          <span style={{ maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {att.file_name}
                          </span>
                          <button
                            type="button"
                            onClick={() => setTicketNewAttachments(prev => prev.filter((_, i) => i !== idx))}
                            style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: 0 }}
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                    </div>

                    {ticketNewAttachments.length < 5 && (
                      <div>
                        <input
                          type="file"
                          id="tablet-create-attachment-input"
                          multiple
                          accept="image/png, image/jpeg, image/webp, application/pdf, .pdf"
                          style={{ display: 'none' }}
                          onChange={(e) => handleUploadAttachment(e.target.files, false)}
                        />
                        <button
                          type="button"
                          disabled={isUploadingAttachment}
                          onClick={() => document.getElementById('tablet-create-attachment-input')?.click()}
                          style={{
                            minHeight: '40px',
                            padding: '0.5rem 1rem',
                            borderRadius: '0.55rem',
                            border: '1px dashed var(--border-light)',
                            backgroundColor: 'var(--bg-card)',
                            color: 'var(--text-primary)',
                            fontSize: '0.8rem',
                            fontWeight: 600,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            cursor: isUploadingAttachment ? 'not-allowed' : 'pointer'
                          }}
                        >
                          {isUploadingAttachment ? <Loader size={15} className="animate-spin" /> : <Paperclip size={15} color="var(--primary)" />}
                          <span>Unggah File Lampiran (Foto / PDF)</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.75rem' }}>
                    <button
                      type="submit"
                      disabled={isSubmittingTicket}
                      style={{
                        minHeight: '44px',
                        padding: '0.65rem 1.5rem',
                        borderRadius: '0.65rem',
                        backgroundColor: 'var(--primary)',
                        color: 'var(--on-primary, #ffffff)',
                        border: 'none',
                        fontWeight: 700,
                        fontSize: '0.85rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        cursor: isSubmittingTicket ? 'not-allowed' : 'pointer'
                      }}
                    >
                      {isSubmittingTicket ? <Loader size={16} className="animate-spin" /> : <Send size={16} />}
                      <span>{isSubmittingTicket ? 'Mengirim...' : 'Kirimkan Tiket'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedTicketId(null)}
                      style={{
                        minHeight: '44px',
                        padding: '0.65rem 1.25rem',
                        borderRadius: '0.65rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--text-secondary)',
                        fontWeight: 600,
                        fontSize: '0.85rem',
                        cursor: 'pointer'
                      }}
                    >
                      Batal
                    </button>
                  </div>
                </form>
              </div>
            ) : ticketDetails ? (
              /* ===================================================================
                 VIEW: TICKET DETAIL & INTERACTIVE CHAT THREAD
                 =================================================================== */
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>

                {/* Detail Header */}
                <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card)', flexShrink: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <span style={{ fontSize: '0.82rem', fontFamily: 'monospace', fontWeight: 800, padding: '0.2rem 0.6rem', borderRadius: '0.45rem', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', border: '1px solid var(--border-light)' }}>
                        #{ticketDetails.ticket_number || ticketDetails.id}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => setShowOfficialContactModal(true)}
                        style={{
                          minHeight: '44px',
                          padding: '0.4rem 0.85rem',
                          borderRadius: '999px',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          color: 'var(--text-secondary)',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          cursor: 'pointer'
                        }}
                        title="Hubungi Kontak Resmi Platform"
                      >
                        <Headphones size={13} color="var(--primary)" />
                        <span>Kontak Resmi</span>
                      </button>

                      {/* Priority Badge */}
                      {(() => {
                        const pMeta = getTicketPriorityMeta(ticketDetails.priority);
                        return (
                          <span style={{
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            padding: '0.25rem 0.65rem',
                            borderRadius: '999px',
                            backgroundColor: pMeta.bg,
                            color: pMeta.color,
                            border: `1px solid ${pMeta.border}`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem'
                          }}>
                            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: pMeta.color }}></span>
                            {pMeta.label}
                          </span>
                        );
                      })()}

                      {/* Status Badge */}
                      {(() => {
                        const sMeta = getTicketStatusBadge(ticketDetails.status, ticketDetails.appeal_decision);
                        return (
                          <span style={{
                            fontSize: '0.74rem',
                            fontWeight: 800,
                            padding: '0.25rem 0.7rem',
                            borderRadius: '999px',
                            backgroundColor: sMeta.bg,
                            color: sMeta.color,
                            border: `1px solid ${sMeta.border}`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem'
                          }}>
                            {(sMeta as any).isRejected ? (
                              <XCircle size={12} strokeWidth={2.5} />
                            ) : sMeta.isDone ? (
                              <Check size={12} strokeWidth={2.5} />
                            ) : (
                              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: sMeta.color }} />
                            )}
                            {sMeta.label}
                          </span>
                        );
                      })()}

                      {ticketDetails.status !== 'closed' && ticketDetails.status !== 'resolved' && (
                        <button
                          type="button"
                          onClick={() => setConfirmCloseTicketOpen(true)}
                          title="Tandai kendala sudah selesai dan tutup tiket"
                          style={{
                            minHeight: '34px',
                            padding: '0.35rem 0.7rem',
                            borderRadius: '0.5rem',
                            border: '1px solid rgba(16, 185, 129, 0.35)',
                            backgroundColor: 'rgba(16, 185, 129, 0.1)',
                            color: 'var(--status-success-text, #047857)',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            fontSize: '0.74rem',
                            fontWeight: 700
                          }}
                        >
                          <CheckCircle2 size={13} />
                          <span>Tandai Selesai</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => fetchTicketDetails(ticketDetails.id)}
                        title="Segarkan Percakapan"
                        style={{ minHeight: '34px', padding: '0.35rem 0.65rem', borderRadius: '0.5rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.74rem', fontWeight: 600 }}
                      >
                        <RefreshCw size={13} className={loadingTicketDetail ? 'animate-spin' : ''} />
                        <span>Segarkan</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedTicketId(null)}
                        title="Tutup Percakapan"
                        style={{ minHeight: '34px', width: '34px', borderRadius: '0.5rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                      >
                        <X size={15} />
                      </button>
                    </div>
                  </div>

                  <h3 style={{ fontSize: '1.2rem', fontWeight: 800, margin: '0 0 0.55rem 0', color: 'var(--text-primary)', lineHeight: 1.35, wordBreak: 'break-word' }}>
                    {ticketDetails.subject}
                  </h3>

                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center', fontSize: '0.74rem' }}>
                    {ticketDetails.store && (
                      <span style={{
                        fontWeight: 700,
                        padding: '0.2rem 0.55rem',
                        borderRadius: '0.45rem',
                        backgroundColor: 'rgba(14, 165, 233, 0.1)',
                        color: '#0284c7',
                        border: '1px solid rgba(14, 165, 233, 0.25)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem'
                      }}>
                        <Store size={12} color="#0284c7" />
                        <span>{ticketDetails.store.name}</span>
                        <span style={{
                          fontSize: '0.58rem',
                          padding: '0.08rem 0.42rem',
                          borderRadius: '4px',
                          background: ['enterprise', 'pro_business'].includes(ticketDetails.store.plan || '')
                            ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)'
                            : ['pro', 'pro_starter'].includes(ticketDetails.store.plan || '')
                              ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)'
                              : 'rgba(148, 163, 184, 0.2)',
                          color: ['enterprise', 'pro_business', 'pro', 'pro_starter'].includes(ticketDetails.store.plan || '') ? '#ffffff' : 'var(--text-secondary)',
                          fontWeight: 800,
                          letterSpacing: '0.04em'
                        }}>
                          {String(ticketDetails.store.plan || 'FREE').toUpperCase()}
                        </span>
                      </span>
                    )}

                    {currentUser && (
                      <span style={{
                        fontWeight: 600,
                        padding: '0.2rem 0.55rem',
                        borderRadius: '0.45rem',
                        backgroundColor: 'var(--bg-deep)',
                        color: 'var(--text-secondary)',
                        border: '1px solid var(--border-light)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem'
                      }}>
                        <User size={12} style={{ color: 'var(--text-muted)' }} />
                        <span>{currentUser.name || 'Pengelola'}</span>
                      </span>
                    )}

                    {(() => {
                      const catMeta = getTicketCategoryMeta(ticketDetails.category);
                      return (
                        <span style={{
                          fontWeight: 700,
                          padding: '0.2rem 0.55rem',
                          borderRadius: '0.45rem',
                          backgroundColor: catMeta.bg,
                          color: catMeta.color,
                          border: catMeta.border,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem'
                        }}>
                          <Tag size={11} style={{ color: catMeta.color }} />
                          <span>{catMeta.label}</span>
                        </span>
                      );
                    })()}

                    <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', fontWeight: 500 }}>
                      Dibuat: {ticketDetails.created_at}
                    </span>
                  </div>
                </div>

                {/* Messages Scroll Area */}
                <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {ticketDetails.messages.map((msg, index) => {
                    const isStaff = msg.sender === 'support' || msg.sender === 'agent';
                    const isSystemBot = msg.sender === 'system';
                    const attList = msg.attachments || [];

                    if (isSystemBot) {
                      return (
                        <div
                          key={msg.id || index}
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
                            boxShadow: '0 4px 16px rgba(0,0,0,0.08)'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', marginBottom: '0.45rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                <Bot size={16} color="#38bdf8" />
                                <strong style={{ fontSize: '0.82rem', color: '#38bdf8', fontWeight: 800 }}>
                                  Sistem Otomatis Catavor
                                </strong>
                              </div>
                              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{msg.timestamp}</span>
                            </div>
                            <p style={{ fontSize: '0.86rem', color: 'var(--text-primary)', margin: 0, lineHeight: 1.55, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                              {msg.message}
                            </p>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={msg.id || index}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: isStaff ? 'flex-start' : 'flex-end',
                          gap: '0.3rem'
                        }}
                      >
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          {isStaff ? (
                            <>
                              <ShieldCheck size={14} color="var(--primary)" />
                              <strong>{msg.sender_name || 'Tim CS Catavor'}</strong>
                            </>
                          ) : (
                            <>
                              <User size={13} color="var(--primary)" />
                              <strong>
                                {ticketDetails.store?.name
                                  ? `${ticketDetails.store.name} (${msg.sender_name || currentUser?.name || 'Pengelola'})`
                                  : (msg.sender_name || currentUser?.name || 'Pengelola')}
                              </strong>
                            </>
                          )}
                          <span>&bull;</span>
                          <span>{msg.timestamp}</span>
                        </div>

                        <div style={{
                          maxWidth: '82%',
                          minWidth: (attList && attList.length > 0) ? '260px' : undefined,
                          padding: '0.9rem 1.15rem',
                          borderRadius: isStaff ? '1.1rem 1.1rem 1.1rem 0.25rem' : '1.1rem 1.1rem 0.25rem 1.1rem',
                          backgroundColor: isStaff ? 'var(--bg-deep)' : 'var(--primary-glow)',
                          border: isStaff ? '1px solid var(--border-light)' : '1px solid var(--primary)',
                          color: 'var(--text-primary)',
                          fontSize: '0.86rem',
                          lineHeight: 1.5,
                          whiteSpace: 'pre-wrap',
                          wordBreak: 'break-word',
                          boxShadow: '0 2px 10px rgba(0,0,0,0.04)'
                        }}>
                          {msg.message}

                          {/* Attachments rendering */}
                          {attList.length > 0 && (
                            <div style={{ marginTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.55rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '0.65rem' }}>
                              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                <Paperclip size={13} color="var(--primary)" /> {attList.length} Lampiran File:
                              </div>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0.6rem' }}>
                                {attList.map((att: any, aIdx: number) => {
                                  const isPdf = (att.file_type || '').includes('pdf') || (att.file_name || '').toLowerCase().endsWith('.pdf') || (att.file_url || '').toLowerCase().endsWith('.pdf');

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
                                            color: 'var(--text-secondary)',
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
                                            padding: '0.42rem 0.65rem',
                                            borderRadius: '0.5rem',
                                            backgroundColor: 'var(--primary, #0284c7)',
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
                                            padding: '0.42rem 0.65rem',
                                            borderRadius: '0.5rem',
                                            backgroundColor: 'var(--bg-deep)',
                                            color: 'var(--text-primary)',
                                            border: '1px solid var(--border-light)',
                                            fontSize: '0.74rem',
                                            fontWeight: 600,
                                            cursor: 'pointer'
                                          }}
                                          title="Unduh Berkas ke Perangkat"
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
                  <div ref={messagesEndRef} />
                </div>

                {/* CSAT 1-Click Rating (When Ticket Resolved) */}
                {['resolved', 'closed'].includes(ticketDetails.status) && (
                  <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)', flexShrink: 0 }}>
                    {ticketDetails.rating ? (
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                          <Star size={18} fill="#f59e0b" color="#f59e0b" />
                          <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#f59e0b' }}>
                            Ulasan Kepuasan Anda: {ticketDetails.rating}/5 Bintang
                          </span>
                        </div>
                        {ticketDetails.rating_comment && (
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                            "{ticketDetails.rating_comment}"
                          </span>
                        )}
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                          <span style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                            Bagaimana kepuasan Anda terhadap penanganan tiket ini?
                          </span>
                          <div style={{ display: 'flex', gap: '0.35rem' }}>
                            {[1, 2, 3, 4, 5].map(star => (
                              <button
                                key={star}
                                type="button"
                                onClick={() => setCsatRating(star)}
                                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0.2rem' }}
                              >
                                <Star
                                  size={20}
                                  fill={star <= csatRating ? '#f59e0b' : 'none'}
                                  color={star <= csatRating ? '#f59e0b' : 'var(--text-muted)'}
                                />
                              </button>
                            ))}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '0.65rem' }}>
                          <input
                            type="text"
                            placeholder="Tulis ulasan atau masukan singkat (opsional)..."
                            value={csatComment}
                            onChange={(e) => setCsatComment(e.target.value)}
                            style={{
                              flex: 1,
                              minHeight: '44px',
                              padding: '0.5rem 0.75rem',
                              borderRadius: '0.5rem',
                              border: '1px solid var(--border-light)',
                              backgroundColor: 'var(--bg-card)',
                              color: 'var(--text-primary)',
                              fontSize: '0.82rem',
                              outline: 'none'
                            }}
                          />
                          <button
                            type="button"
                            disabled={isSubmittingCSAT}
                            onClick={handleRatingSubmit}
                            style={{
                              minHeight: '44px',
                              padding: '0 1rem',
                              borderRadius: '0.5rem',
                              backgroundColor: '#f59e0b',
                              color: '#ffffff',
                              border: 'none',
                              fontWeight: 700,
                              fontSize: '0.8rem',
                              cursor: isSubmittingCSAT ? 'not-allowed' : 'pointer'
                            }}
                          >
                            {isSubmittingCSAT ? 'Menyimpan...' : 'Kirim Ulasan'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Reply Bar Footer (read-only untuk closed ATAU banding yang sudah diputuskan) */}
                {(() => {
                  const isSelAppeal = ['appeal', 'compliance'].includes(String(ticketDetails.category || '').toLowerCase()) || String(ticketDetails.subject || '').toLowerCase().includes('banding');
                  const isSelRejected = ticketDetails.status === 'resolved' && isSelAppeal && ticketDetails.appeal_decision === 'rejected';
                  const isSelApproved = ticketDetails.status === 'resolved' && isSelAppeal && ticketDetails.appeal_decision === 'approved';
                  const isSelReadOnly = ticketDetails.status === 'closed' || (ticketDetails.status === 'resolved' && isSelAppeal);

                  if (isSelReadOnly) {
                    return (
                      <div style={{
                        padding: '0.95rem 1.5rem',
                        textAlign: isSelRejected ? 'left' : 'center',
                        backgroundColor: isSelRejected ? 'rgba(225, 29, 72, 0.08)' : isSelApproved ? 'rgba(16, 185, 129, 0.08)' : 'rgba(100, 116, 139, 0.08)',
                        borderTop: `1px solid ${isSelRejected ? 'rgba(225, 29, 72, 0.3)' : isSelApproved ? 'rgba(16, 185, 129, 0.3)' : 'rgba(100, 116, 139, 0.25)'}`,
                        flexShrink: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.3rem',
                      }}>
                        <span style={{ fontSize: '0.82rem', color: isSelRejected ? '#be123c' : isSelApproved ? '#047857' : 'var(--text-secondary)', fontWeight: 800 }}>
                          {isSelRejected
                            ? 'Keputusan Banding: Permohonan Ditolak (Riwayat Read-Only)'
                            : isSelApproved
                              ? 'Keputusan Banding: Diterima — Katalog Dipulihkan (Read-Only)'
                              : ticketDetails.status === 'closed'
                                ? 'Tiket ini telah ditutup permanen (Read-Only). Silakan ajukan tiket baru jika memiliki kendala lain.'
                                : 'Sesi Banding Selesai Diputuskan (Read-Only).'}
                        </span>
                        {isSelRejected && ticketDetails.decision_official_reason && (
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-primary)', lineHeight: 1.5 }}>
                            Alasan Resmi: {ticketDetails.decision_official_reason}
                          </span>
                        )}
                      </div>
                    );
                  }
                  return (
                  <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card)', flexShrink: 0 }}>
                    {ticketDetails.status === 'resolved' && (
                      <div style={{ marginBottom: '0.65rem', padding: '0.55rem 0.85rem', borderRadius: '0.55rem', backgroundColor: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.25)', fontSize: '0.78rem', color: '#10b981', fontWeight: 600 }}>
                        Tiket berstatus Selesai (Masa Sanggah 7 Hari). Kirim balasan di bawah kapan saja untuk membuka kembali tiket otomatis.
                      </div>
                    )}

                    {/* Attachment Chips before sending */}
                    {ticketReplyAttachments.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '0.5rem' }}>
                        {ticketReplyAttachments.map((att, i) => (
                          <div
                            key={i}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              padding: '0.3rem 0.6rem',
                              borderRadius: '0.45rem',
                              backgroundColor: 'var(--bg-deep)',
                              border: '1px solid var(--border-light)',
                              fontSize: '0.74rem'
                            }}
                          >
                            <FileText size={13} color="var(--primary)" />
                            <span style={{ maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {att.file_name}
                            </span>
                            <button
                              type="button"
                              onClick={() => setTicketReplyAttachments(prev => prev.filter((_, idx) => idx !== i))}
                              style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: 0 }}
                            >
                              <X size={13} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <form noValidate onSubmit={handleSendReplySubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                      <textarea
                        rows={2}
                        value={ticketReplyText}
                        onChange={(e) => setTicketReplyText(e.target.value)}
                        placeholder="Tuliskan tanggapan balasan atau penjelasan tambahan..."
                        style={{
                          width: '100%',
                          padding: '0.75rem',
                          borderRadius: '0.6rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          color: 'var(--text-primary)',
                          fontSize: '0.86rem',
                          outline: 'none',
                          resize: 'none',
                          lineHeight: 1.45,
                          boxSizing: 'border-box'
                        }}
                      />

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div>
                          <input
                            type="file"
                            id="tablet-reply-attachment-input"
                            multiple
                            accept="image/png, image/jpeg, image/webp, application/pdf, .pdf"
                            style={{ display: 'none' }}
                            onChange={(e) => handleUploadAttachment(e.target.files, true)}
                          />
                          <button
                            type="button"
                            disabled={isUploadingAttachment || ticketReplyAttachments.length >= 5}
                            onClick={() => document.getElementById('tablet-reply-attachment-input')?.click()}
                            style={{
                              minHeight: '44px',
                              padding: '0.45rem 0.9rem',
                              borderRadius: '0.55rem',
                              border: '1px solid var(--border-light)',
                              backgroundColor: 'var(--bg-deep)',
                              color: 'var(--text-primary)',
                              fontSize: '0.78rem',
                              fontWeight: 600,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.4rem',
                              cursor: isUploadingAttachment || ticketReplyAttachments.length >= 5 ? 'not-allowed' : 'pointer'
                            }}
                          >
                            {isUploadingAttachment ? <Loader size={14} className="animate-spin" /> : <Paperclip size={14} color="var(--primary)" />}
                            <span>Lampirkan Berkas (Maks. 5)</span>
                          </button>
                        </div>

                        <button
                          type="submit"
                          disabled={isSubmittingReply || (!ticketReplyText.trim() && ticketReplyAttachments.length === 0)}
                          style={{
                            minHeight: '44px',
                            padding: '0 1.25rem',
                            borderRadius: '0.55rem',
                            backgroundColor: 'var(--primary)',
                            color: 'var(--on-primary, #ffffff)',
                            border: 'none',
                            fontWeight: 700,
                            fontSize: '0.84rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            cursor: isSubmittingReply || (!ticketReplyText.trim() && ticketReplyAttachments.length === 0) ? 'not-allowed' : 'pointer',
                            opacity: (!ticketReplyText.trim() && ticketReplyAttachments.length === 0) ? 0.6 : 1
                          }}
                        >
                          {isSubmittingReply ? <Loader size={15} className="animate-spin" /> : <Send size={15} />}
                          <span>Kirim Balasan</span>
                        </button>
                      </div>
                    </form>
                  </div>
                  );
                })()}
              </div>
            ) : null
          }
        />
      </div>

      {/* ===================================================================
          3. ATTACHMENT LIGHTBOX & DOCUMENT PREVIEW MODALS
          =================================================================== */}
      {docPreview && docPreview.isOpen && (
        <React.Suspense fallback={null}>
          <DocumentPreviewModal
            data={docPreview}
            onClose={() => setDocPreview(null)}
            token={token}
          />
        </React.Suspense>
      )}

      {/* Tablet Official Contact Modal */}
      <TabletOfficialContactModal
        isOpen={showOfficialContactModal}
        onClose={() => setShowOfficialContactModal(false)}
        showToast={showToast}
        platformSettings={platformSettings}
      />

      {/* Confirm Close Ticket Modal (Tablet) */}
      {confirmCloseTicketOpen && ticketDetails && createPortal(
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
            aria-labelledby="tablet-close-ticket-title"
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
                <div style={{ width: '40px', height: '40px', borderRadius: '0.7rem', backgroundColor: 'rgba(16, 185, 129, 0.14)', border: '1px solid rgba(16, 185, 129, 0.3)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <CheckCircle2 size={20} />
                </div>
                <h4 id="tablet-close-ticket-title" style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  Tandai Tiket Selesai?
                </h4>
              </div>
              <button
                type="button"
                disabled={isClosingTicket}
                onClick={() => setConfirmCloseTicketOpen(false)}
                aria-label="Tutup dialog"
                style={{ minWidth: '44px', minHeight: '44px', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={18} />
              </button>
            </div>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              Tiket <strong style={{ color: 'var(--text-primary)' }}>#{ticketDetails.ticket_number || ticketDetails.id}</strong> akan ditutup permanen (Read-Only). Setelah ditutup, Anda dapat memberikan penilaian layanan.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', paddingTop: '0.25rem' }}>
              <button
                type="button"
                className="btn-secondary"
                disabled={isClosingTicket}
                onClick={() => setConfirmCloseTicketOpen(false)}
                style={{ minHeight: '44px', padding: '0.55rem 1.15rem', borderRadius: '0.6rem', fontSize: '0.84rem', fontWeight: 700 }}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={isClosingTicket}
                onClick={async () => {
                  if (!ticketDetails?.id || isClosingTicket) return;
                  setIsClosingTicket(true);
                  try {
                    const res = await fetch(`/api/support/tickets/${ticketDetails.id}/close`, {
                      method: 'POST',
                      headers: getAuthHeaders()
                    });
                    const data = await res.json();
                    if (res.ok && data.success) {
                      showToast('Tiket bantuan berhasil ditandai selesai dan ditutup.');
                      setConfirmCloseTicketOpen(false);
                      setTicketDetails(prev => prev ? { ...prev, status: 'closed' } : null);
                      setTickets(prev => prev.map(t => t.id === ticketDetails.id ? { ...t, status: 'closed' } : t));
                      fetchTicketDetails(ticketDetails.id);
                      fetchSupportTickets(true);
                    } else {
                      showToast(data.message || 'Gagal menutup tiket bantuan.', 'error');
                    }
                  } catch {
                    showToast('Koneksi terputus. Gagal menutup tiket bantuan.', 'error');
                  } finally {
                    setIsClosingTicket(false);
                  }
                }}
                style={{ minHeight: '44px', padding: '0.55rem 1.2rem', borderRadius: '0.6rem', fontSize: '0.84rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#059669' }}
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
};
