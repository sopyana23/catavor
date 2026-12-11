export interface PlatformFaqItem {
  id: number;
  question: string;
  answer: string;
  category: string;
  sort_order: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface ResolvedPlatformIdentity {
  brandName: string;
  companyName: string;
  legalJurisdiction: string;
  companyAddress: string;
  companyPhone: string;
  companyOperationalHours: string;
  companyWebsiteUrl: string;
  officialWhatsappDigits: string;
  officialWhatsappFormatted: string;
  officialEmail: string;
  rekberPartnerName: string;
  copyrightText: string;
}

export function formatIndonesianPhoneDigits(raw: string | undefined | null): { digits: string; formatted: string } {
  const digitsOnly = String(raw || '').replace(/\D/g, '');
  let clean = digitsOnly;
  if (clean.startsWith('0')) clean = `62${clean.slice(1)}`;
  else if (clean.startsWith('8')) clean = `62${clean}`;
  if (!clean) clean = '62811220227';

  if (clean.startsWith('62')) {
    const national = clean.slice(2);
    if (national.length <= 3) return { digits: clean, formatted: national ? `+62 ${national}` : '+62' };
    const head = national.slice(0, 3);
    const tail = national.slice(3).match(/.{1,4}/g) || [];
    return { digits: clean, formatted: `+62 ${[head, ...tail].join(' ')}` };
  }
  const chunks = clean.match(/.{1,4}/g) || [clean];
  return { digits: clean, formatted: `+${chunks.join(' ')}` };
}

export function resolvePlatformIdentity(settings?: Record<string, string | undefined | null> | null): ResolvedPlatformIdentity {
  const s = settings || {};
  const brandName = String(s.store_title || s.platform_brand_name || 'Catavor').trim() || 'Catavor';
  const companyName = String(s.company_name || s.legal_entity_name || 'PT Catavor Media Digital').trim() || 'PT Catavor Media Digital';
  const legalJurisdiction = String(s.legal_jurisdiction || 'Hukum Republik Indonesia').trim() || 'Hukum Republik Indonesia';
  const companyAddress = String(s.company_address || '').trim();
  const companyPhone = String(s.company_phone || '').trim();
  const companyOperationalHours = String(s.company_operational_hours || '').trim();
  const companyWebsiteUrl = String(s.company_website_url || '').trim();
  const rawWa = s.platform_official_whatsapp || s.contact_whatsapp || s.rekber_wa_number || '62811220227';
  const { digits: officialWhatsappDigits, formatted: officialWhatsappFormatted } = formatIndonesianPhoneDigits(rawWa);
  const officialEmail = String(s.platform_official_email || s.contact_email || 'support@catavor.com').trim().toLowerCase() || 'support@catavor.com';
  const rekberPartnerName = String(s.rekber_partner_name || 'Rekber Syariah').trim() || 'Rekber Syariah';

  const customCopyright = String(s.company_copyright_text || '').trim();
  const year = new Date().getFullYear();
  const copyrightText = customCopyright || `© ${year} ${brandName} (${companyName}). Hak Cipta Dilindungi.`;

  return {
    brandName,
    companyName,
    legalJurisdiction,
    companyAddress,
    companyPhone,
    companyOperationalHours,
    companyWebsiteUrl,
    officialWhatsappDigits,
    officialWhatsappFormatted,
    officialEmail,
    rekberPartnerName,
    copyrightText,
  };
}

export function interpolatePlatformText(
  text: string | undefined | null,
  settings?: Record<string, string | undefined | null> | null
): string {
  const raw = String(text ?? '');
  if (!raw || !raw.includes('{{')) return raw;
  const id = resolvePlatformIdentity(settings);
  const replacements: Record<string, string> = {
    '{{brand_name}}': id.brandName,
    '{{store_title}}': id.brandName,
    '{{company_name}}': id.companyName,
    '{{legal_entity_name}}': id.companyName,
    '{{legal_jurisdiction}}': id.legalJurisdiction,
    '{{company_address}}': id.companyAddress || 'Indonesia',
    '{{company_phone}}': id.companyPhone || id.officialWhatsappFormatted,
    '{{company_operational_hours}}': id.companyOperationalHours || 'Senin - Jumat, 09:00 - 17:00 WIB',
    '{{company_website_url}}': id.companyWebsiteUrl,
    '{{official_whatsapp}}': id.officialWhatsappFormatted,
    '{{official_email}}': id.officialEmail,
    '{{rekber_partner_name}}': id.rekberPartnerName,
  };
  let out = raw;
  for (const [token, val] of Object.entries(replacements)) {
    out = out.split(token).join(val);
  }
  return out;
}
