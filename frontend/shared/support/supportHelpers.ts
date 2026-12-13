export interface SupportSelectOption {
  value: string;
  label: string;
  shortLabel?: string;
}

export const SUPPORT_TICKET_CATEGORIES: SupportSelectOption[] = [
  { value: 'billing', label: 'Pembayaran & Paket Pro', shortLabel: 'Pembayaran' },
  { value: 'technical', label: 'Kendala Teknis & Fitur', shortLabel: 'Teknis' },
  { value: 'catalog_help', label: 'Bantuan Pengelolaan Katalog', shortLabel: 'Katalog' },
  { value: 'account', label: 'Akun & Profil', shortLabel: 'Akun' },
  { value: 'general', label: 'Pertanyaan Umum', shortLabel: 'Umum' },
  { value: 'compliance', label: 'Kepatuhan & Banding', shortLabel: 'Banding' },
];

export const SUPPORT_TICKET_PRIORITIES: SupportSelectOption[] = [
  { value: 'low', label: 'Rendah (Pertanyaan Umum)', shortLabel: 'Rendah' },
  { value: 'medium', label: 'Sedang (Kendala Standar)', shortLabel: 'Sedang' },
  { value: 'high', label: 'Tinggi (Urgensi Bisnis)', shortLabel: 'Tinggi' },
  { value: 'urgent', label: 'Mendesak (Darurat)', shortLabel: 'Mendesak' },
];

export const SUPPORT_TEMPLATE_CATEGORIES: SupportSelectOption[] = [
  { value: 'general', label: 'Umum & Greeting' },
  { value: 'billing', label: 'Keuangan & Billing' },
  { value: 'technical', label: 'Kendala Teknis' },
  { value: 'closing', label: 'Penutupan Tiket' },
  { value: 'account', label: 'Akun & Keamanan' },
];

export const SUPPORT_MAX_ATTACHMENTS = 5;
export const SUPPORT_MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

/** Resolves merchant store display name safely from backend store_title or legacy fallbacks. */
export function resolveTicketStoreTitle(ticket: any): string {
  const candidates = [
    ticket?.store?.store_title,
    ticket?.store?.name,
    ticket?.store_title,
    ticket?.store_name,
    ticket?.store?.slug,
    ticket?.store_slug,
    ticket?.user?.name,
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim().length > 0) {
      return c.trim();
    }
  }
  return 'Merchant';
}

/** Resolves total message count from backend message_count with fallback to loaded messages length. */
export function resolveTicketMessageCount(ticket: any): number {
  if (typeof ticket?.message_count === 'number' && Number.isFinite(ticket.message_count) && ticket.message_count >= 0) {
    return ticket.message_count;
  }
  return Array.isArray(ticket?.messages) ? ticket.messages.length : 0;
}

export interface CannedTemplateContext {
  merchantName?: string;
  storeTitle?: string;
  ticketNumber?: string;
  agentName?: string;
}

/** Replaces standard canned response placeholders across all three frontends consistently. */
export function interpolateCannedTemplate(content: string, ctx: CannedTemplateContext): string {
  if (!content) return '';
  const merchantName = (ctx.merchantName || '').trim() || 'Bapak/Ibu Merchant';
  const storeTitle = (ctx.storeTitle || '').trim() || 'Merchant Anda';
  const ticketNumber = (ctx.ticketNumber || '').trim() || '-';
  const agentName = (ctx.agentName || '').trim() || 'Tim Support Catavor';

  return content
    .replace(/\{\{\s*merchant_name\s*\}\}/gi, merchantName)
    .replace(/\{\{\s*store_name\s*\}\}/gi, storeTitle)
    .replace(/\{\{\s*ticket_number\s*\}\}/gi, ticketNumber)
    .replace(/\{\{\s*agent_name\s*\}\}/gi, agentName);
}

export function generateSupportIdempotencyKey(prefix: string = 'sup'): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}-${crypto.randomUUID()}`;
    }
  } catch {
    // Fallback below
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getSupportSenderFirstName(rawName?: string | null, fallback: string = 'Pengelola'): string {
  const cleaned = String(rawName || '').trim();
  if (!cleaned) return fallback;
  const first = cleaned.split(/\s+/)[0];
  return first || fallback;
}

export function formatSupportDateTime(raw?: string | null): string {
  if (!raw) return '';
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return String(raw);
  return dt.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Normalizes a support ticket message payload from backend DTOs (`sender_type`, `sender`)
 * so `system` auto-replies, `agent` support messages, and `user` merchant messages
 * are consistently attributed across list previews, optimistic creates, and full threads.
 */
export function normalizeSupportMessage(m: any, fallbackMerchantName?: string): {
  id: any;
  sender: string;
  sender_name: string;
  message: string;
  timestamp: string;
  read_at?: any;
  attachments: any[];
} {
  const sender = String(m?.sender || m?.sender_type || 'user').trim().toLowerCase() || 'user';
  let senderName: string;
  if (sender === 'agent' || sender === 'support') {
    senderName = 'Catavor Official Support';
  } else if (sender === 'system') {
    senderName = 'Sistem Otomatis Catavor';
  } else {
    senderName = getSupportSenderFirstName(
      m?.sender?.name || m?.sender_name || fallbackMerchantName,
      'Pengelola',
    );
  }
  return {
    id: m?.id,
    sender,
    sender_name: senderName,
    message: String(m?.message || ''),
    timestamp: m?.timestamp || formatSupportDateTime(m?.created_at),
    read_at: m?.read_at,
    attachments: Array.isArray(m?.attachments) ? m.attachments : [],
  };
}

/**
 * Normalizes a support ticket DTO returned by list/detail/create endpoints.
 */
export function normalizeSupportTicket(
  t: any,
  fallbackMerchantName?: string,
  options?: { isViewed?: boolean },
) {
  const msgs = Array.isArray(t?.messages) ? t.messages : [];
  const normalizedMsgs = msgs.map((m: any) => normalizeSupportMessage(m, fallbackMerchantName));
  const unreadAgentCount = normalizedMsgs.filter(
    (m: any) => (m.sender === 'agent' || m.sender === 'support') && !m.read_at,
  ).length;
  const isViewed = Boolean(options?.isViewed);
  const unreadCount = isViewed
    ? 0
    : typeof t?.unread_count === 'number'
      ? t.unread_count
      : unreadAgentCount;

  return {
    id: t?.id,
    ticket_number: t?.ticket_number,
    store_id: t?.store_id,
    store_slug: t?.store?.slug || (typeof t?.store_slug === 'string' ? t.store_slug : undefined),
    store: t?.store,
    subject: t?.subject,
    category: t?.category,
    priority: t?.priority,
    status: t?.status,
    appeal_decision: t?.appeal_decision,
    decision_official_reason: t?.decision_official_reason,
    decided_at: t?.decided_at,
    decided_by: t?.decided_by,
    resolved_at: t?.resolved_at,
    raw_updated_at: t?.updated_at,
    raw_last_message_at: t?.last_message_at || t?.updated_at,
    unread_count: unreadCount,
    has_unread: unreadCount > 0,
    message_count: typeof t?.message_count === 'number' ? t.message_count : normalizedMsgs.length,
    rating: t?.rating,
    rating_comment: t?.rating_comment,
    rated_at: t?.rated_at,
    sla_due_at: t?.sla_due_at,
    sla_breached: t?.sla_breached,
    created_at: formatSupportDateTime(t?.created_at),
    updated_at: formatSupportDateTime(t?.updated_at),
    last_message_at: t?.last_message_at ? formatSupportDateTime(t.last_message_at) : undefined,
    messages: normalizedMsgs,
  };
}
