import { normalizeQuickWANumber } from '../../../shared/whatsapp/quickStoreWhatsApp';
export interface WAContactItem {
  id: string;
  label: string;
  number: string;
  is_default?: boolean;
  use_for_storefront?: boolean;
}

export interface ResolvedWAContact {
  id: string;
  label: string;
  number: string;
  cleanNumber: string;
  isDefault: boolean;
}

export function parseWAContacts(raw: string | null | undefined): WAContactItem[] {
  if (!raw) return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed
          .map((item: any, idx: number) => ({
            id: String(item.id || `wa_${idx + 1}`),
            label: item.label || item.name || (idx === 0 ? 'WhatsApp Utama' : `WhatsApp CS ${idx + 1}`),
            number: String(item?.number ?? item?.phone ?? item?.whatsapp ?? '').trim(),
            is_default: Boolean(item.is_default ?? (idx === 0)),
            use_for_storefront: Boolean(item.use_for_storefront ?? (idx === 0)),
          }))
          .filter((item) => item.number !== '');
      }
    } catch {}
  }

  return [
    {
      id: 'wa_main',
      label: 'WhatsApp Toko',
      number: trimmed,
      is_default: true,
      use_for_storefront: true,
    },
  ];
}

export function getStorefrontDefaultWA(contacts: WAContactItem[], fallbackRaw?: string | null): ResolvedWAContact {
  const list = contacts && contacts.length > 0 ? contacts : parseWAContacts(fallbackRaw);
  if (!list || list.length === 0) {
    return { id: 'default', label: 'WhatsApp', number: '', cleanNumber: '', isDefault: false };
  }

  let chosen = list.find((c) => c.use_for_storefront);
  if (!chosen) chosen = list.find((c) => c.is_default);
  if (!chosen) chosen = list[0];

  const clean = normalizeQuickWANumber(chosen.number);
  return {
    id: chosen.id,
    label: chosen.label || 'WhatsApp Resmi',
    number: chosen.number,
    cleanNumber: clean,
    isDefault: true,
  };
}

export function resolveProductWAContact(
  item: any,
  contacts: WAContactItem[],
  fallbackRaw?: string | null,
): ResolvedWAContact {
  const list = contacts && contacts.length > 0 ? contacts : parseWAContacts(fallbackRaw);
  if (!list || list.length === 0) {
    return { id: 'default', label: 'WhatsApp', number: '', cleanNumber: '', isDefault: false };
  }

  const targetId = item?.detailed_info?.whatsapp_contact_id || item?.attributes?.whatsapp_contact_id;
  if (targetId && targetId !== 'default') {
    const matched = list.find((c) => c.id === targetId)
      ?? list.find(c => c.id === String(targetId).replace(/_/g, '-'));
    if (matched) {
      const clean = normalizeQuickWANumber(matched.number);
      if (clean) {
        return {
          id: matched.id,
          label: matched.label || 'WhatsApp CS',
          number: matched.number,
          cleanNumber: clean,
          isDefault: Boolean(matched.is_default || matched.use_for_storefront),
        };
      }
    }
  }

  return getStorefrontDefaultWA(list, fallbackRaw);
}

export function buildWALink(phoneNumber: string, messageText: string): string {
  const cleanNumber = normalizeQuickWANumber(phoneNumber);
  if (!cleanNumber) return '#';
  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(messageText)}`;
}

export const isNonEmptyValue = (val: any): boolean => {
  if (val === null || val === undefined) return false;
  if (typeof val === 'string') {
    const s = val.trim().toLowerCase();
    return s.length > 0 && s !== 'null' && s !== 'undefined' && s !== '-' && s !== 'none';
  }
  if (typeof val === 'number') return !isNaN(val);
  if (typeof val === 'boolean') return true;
  return false;
};

export const getCatalogItemUnit = (prod: any): string => {
  if (prod?.unit) return prod.unit;
  switch (prod?.product_type) {
    case 'food':
      return 'Porsi';
    case 'service':
      return 'Sesi';
    case 'digital':
      return 'Lisensi';
    case 'property':
      return 'Unit';
    case 'fauna':
      return 'Ekor';
    case 'plant':
      return 'Pot';
    default:
      return 'Pcs';
  }
};
