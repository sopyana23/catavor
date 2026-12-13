import { validateStoreWhatsAppNumber } from '../whatsapp/quickStoreWhatsApp.ts';

export type FieldErrors<K extends string = string> = Partial<Record<K, string>>;

export interface ValidationOutcome<K extends string = string> {
  valid: boolean;
  errors: FieldErrors<K>;
  firstErrorKey: K | null;
}

export interface SettingsValidationOutcome extends ValidationOutcome<string> {
  targetTab: 'general' | 'contact' | 'about' | null;
}

export function isValidEmailAddress(email: string): boolean {
  const trimmed = (email || '').trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0 || atIdx !== trimmed.lastIndexOf('@')) return false;
  const domain = trimmed.slice(atIdx + 1);
  if (!domain || !domain.includes('.') || domain.startsWith('.') || domain.endsWith('.')) {
    return false;
  }
  return true;
}

export function isValidHttpUrl(raw: string): boolean {
  const trimmed = (raw || '').trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const host = (parsed.hostname || '').trim();
    if (!host || !host.includes('.') || host.startsWith('.') || host.endsWith('.') || host.includes('..')) {
      return false;
    }
    if (!/^[a-z0-9.-]+$/i.test(host)) {
      return false;
    }
    const labels = host.split('.');
    const tld = labels[labels.length - 1] || '';
    if (tld.length < 2 || !/^[a-z0-9-]+$/i.test(tld) || labels.some((label) => !label)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function finalizeOutcome<K extends string>(
  errors: FieldErrors<K>,
  order: readonly K[],
): ValidationOutcome<K> {
  const firstErrorKey = order.find((k) => Boolean(errors[k])) ?? (Object.keys(errors)[0] as K | undefined) ?? null;
  return {
    valid: firstErrorKey === null,
    errors,
    firstErrorKey,
  };
}

export function validateLoginFields(input: {
  email: string;
  password: string;
}): ValidationOutcome<'email' | 'password'> {
  const errors: FieldErrors<'email' | 'password'> = {};
  const email = (input.email || '').trim();
  if (!email) {
    errors.email = 'Alamat email wajib diisi.';
  } else if (!isValidEmailAddress(email)) {
    errors.email = 'Format alamat email tidak valid.';
  }
  if (!input.password) {
    errors.password = 'Kata sandi wajib diisi.';
  }
  return finalizeOutcome(errors, ['email', 'password']);
}

export function validateForgotPasswordEmail(email: string): ValidationOutcome<'email'> {
  const errors: FieldErrors<'email'> = {};
  const trimmed = (email || '').trim();
  if (!trimmed) {
    errors.email = 'Alamat email wajib diisi.';
  } else if (!isValidEmailAddress(trimmed)) {
    errors.email = 'Format alamat email tidak valid.';
  }
  return finalizeOutcome(errors, ['email']);
}

export function validateForgotPasswordReset(input: {
  otp: string;
  newPassword: string;
  confirmPassword: string;
}): ValidationOutcome<'otp' | 'new_password' | 'confirm_password'> {
  const errors: FieldErrors<'otp' | 'new_password' | 'confirm_password'> = {};
  const otp = (input.otp || '').trim();
  if (!otp) {
    errors.otp = 'Kode OTP 6 digit wajib diisi.';
  } else if (!/^\d{6}$/.test(otp)) {
    errors.otp = 'Kode OTP harus terdiri dari 6 digit angka.';
  }

  if (!input.newPassword) {
    errors.new_password = 'Kata sandi baru wajib diisi.';
  } else if (input.newPassword.length < 10) {
    errors.new_password = 'Kata sandi baru minimal 10 karakter.';
  } else if (new TextEncoder().encode(input.newPassword).length > 72) {
    errors.new_password = 'Kata sandi baru maksimal 72 byte.';
  }

  if (!input.confirmPassword) {
    errors.confirm_password = 'Konfirmasi kata sandi wajib diisi.';
  } else if (input.newPassword !== input.confirmPassword) {
    errors.confirm_password = 'Konfirmasi kata sandi tidak cocok.';
  }

  return finalizeOutcome(errors, ['otp', 'new_password', 'confirm_password']);
}

export function validateFirstPasswordFields(input: {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}): ValidationOutcome<'name' | 'email' | 'password' | 'confirm_password'> {
  const errors: FieldErrors<'name' | 'email' | 'password' | 'confirm_password'> = {};
  if (!(input.name || '').trim()) {
    errors.name = 'Nama pengelola wajib diisi.';
  }
  const email = (input.email || '').trim();
  if (!email) {
    errors.email = 'Alamat email wajib diisi.';
  } else if (!isValidEmailAddress(email)) {
    errors.email = 'Format alamat email tidak valid.';
  }
  if (!input.password) {
    errors.password = 'Kata sandi baru wajib diisi.';
  } else if (input.password.length < 10) {
    errors.password = 'Kata sandi baru minimal 10 karakter.';
  } else if (new TextEncoder().encode(input.password).length > 72) {
    errors.password = 'Kata sandi maksimal 72 byte.';
  }
  if (!input.confirmPassword) {
    errors.confirm_password = 'Konfirmasi kata sandi wajib diisi.';
  } else if (input.password !== input.confirmPassword) {
    errors.confirm_password = 'Konfirmasi kata sandi tidak cocok.';
  }
  return finalizeOutcome(errors, ['name', 'email', 'password', 'confirm_password']);
}

export function validateProfileNameField(name: string): ValidationOutcome<'name'> {
  const errors: FieldErrors<'name'> = {};
  const trimmed = (name || '').trim();
  if (!trimmed) {
    errors.name = 'Nama lengkap pengelola wajib diisi.';
  } else if (trimmed.length < 2) {
    errors.name = 'Nama lengkap minimal 2 karakter.';
  }
  return finalizeOutcome(errors, ['name']);
}

const RESERVED_CATALOG_SLUGS = new Set([
  'api', 'sanctum', 'desktop', 'mobile', 'tablet', 'assets', 'login',
  'forgot-password', 'reset-password', 'register', 'checkout', 'admin',
  'catavor', 'catafor', 'katavor', 'katafor', 'platform', 'system', 'ops',
  'dashboard', 'terms', 'privacy', 'acceptable-use', 'acceptable_use',
  'syarat-ketentuan', 'kebijakan-privasi', 'ketentuan-penggunaan', 'policies',
  'kebijakan', 'legal', 'prohibited', 'barang-terlarang', 'ketentuan-langganan',
  'transactions', 'pedoman-transaksi', 'moderation', 'standar-moderasi',
  'explore', 'directory', 'internal', 'staff', 'settings', 'pengaturan',
  'notifications', 'notifikasi', 'articles', 'artikel', 'subscription',
  'langganan', 'help', 'bantuan', 'support', 'catalogs', 'select-catalog',
  'stores', 'tentang', 'tentang-kami', 'about', 'kontak', 'contact',
]);

export function isReservedCatalogSlug(slug?: string | null): boolean {
  const clean = (slug || '').trim().toLowerCase();
  if (!clean) return false;
  return RESERVED_CATALOG_SLUGS.has(clean);
}

export function deriveAutoStoreSlug(storeName: string): string {
  return (storeName || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30);
}

export function validateCreateStoreFields(input: {
  storeName: string;
  storeSlug: string;
  whatsappNumber?: string;
  slugUnavailable?: boolean;
  slugMessage?: string;
}): ValidationOutcome<'store_name' | 'store_slug' | 'whatsapp_number'> {
  const errors: FieldErrors<'store_name' | 'store_slug' | 'whatsapp_number'> = {};
  const trimmedName = (input.storeName || '').trim();
  const nameCharCount = Array.from(trimmedName).length;
  if (!trimmedName) {
    errors.store_name = 'Nama katalog / usaha wajib diisi.';
  } else if (nameCharCount < 3) {
    errors.store_name = 'Nama katalog / usaha minimal 3 karakter.';
  } else if (nameCharCount > 100) {
    errors.store_name = 'Nama katalog / usaha maksimal 100 karakter.';
  }

  const cleanSlug = (input.storeSlug || '').trim().toLowerCase();
  const alnumCount = cleanSlug.replace(/[^a-z0-9]/g, '').length;
  if (!cleanSlug) {
    errors.store_slug = 'Link username katalog wajib diisi.';
  } else if (cleanSlug.length < 3 || alnumCount < 3) {
    errors.store_slug = 'Link username minimal 3 karakter huruf atau angka.';
  } else if (cleanSlug.length > 50) {
    errors.store_slug = 'Link username maksimal 50 karakter.';
  } else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug)) {
    errors.store_slug = 'Link username hanya boleh berisi huruf kecil, angka, dan tanda hubung (tanpa diawali atau diakhiri tanda hubung).';
  } else if (isReservedCatalogSlug(cleanSlug)) {
    errors.store_slug = `Username link '${cleanSlug}' dicadangkan oleh sistem Catavor. Silakan pilih nama lain.`;
  } else if (input.slugUnavailable) {
    errors.store_slug = input.slugMessage || 'Username link katalog sudah digunakan. Silakan pilih username lain.';
  }

  const waCheck = validateStoreWhatsAppNumber(input.whatsappNumber || '');
  if (!waCheck.valid) {
    errors.whatsapp_number = waCheck.message || 'Nomor WhatsApp bisnis wajib diisi.';
  }

  return finalizeOutcome(errors, ['store_name', 'store_slug', 'whatsapp_number']);
}

export function validateRegistrationStep2Fields(input: {
  storeName: string;
  storeSlug: string;
  whatsappNumber: string;
}): ValidationOutcome<'store_name' | 'store_slug' | 'whatsapp_number'> {
  return validateCreateStoreFields({
    storeName: input.storeName,
    storeSlug: input.storeSlug,
    whatsappNumber: input.whatsappNumber,
  });
}

export function validateSupportTicketFields(input: {
  subject: string;
  message: string;
}): ValidationOutcome<'subject' | 'message'> {
  const errors: FieldErrors<'subject' | 'message'> = {};
  if (!(input.subject || '').trim()) {
    errors.subject = 'Judul kendala / subjek wajib diisi.';
  }
  if (!(input.message || '').trim()) {
    errors.message = 'Rincian pesan kendala wajib diisi.';
  }
  return finalizeOutcome(errors, ['subject', 'message']);
}

export interface AboutCardInput {
  icon?: string;
  title?: string;
  content?: string;
}

export interface SocialLinkInput {
  platform?: string;
  url?: string;
}

export function validateOfficialWebsiteField(officialWebsite: string): string | null {
  const officialSite = (officialWebsite || '').trim();
  if (!officialSite) return null;
  if (!isValidHttpUrl(officialSite)) {
    const hasHttpScheme = /^https?:\/\//i.test(officialSite);
    return hasHttpScheme
      ? 'Format URL website resmi tidak valid. Gunakan domain lengkap, contoh: https://tokokami.com'
      : 'URL website resmi harus diawali http:// atau https:// (contoh: https://tokokami.com).';
  }
  return null;
}

export function validateSocialUrlField(socialUrl: string): string | null {
  const u = (socialUrl || '').trim();
  if (!u) return 'URL tautan profil wajib diisi.';
  if (!isValidHttpUrl(u)) {
    const hasHttpScheme = /^https?:\/\//i.test(u);
    return hasHttpScheme
      ? 'Format URL tautan profil tidak valid. Gunakan domain lengkap, contoh: https://instagram.com/toko'
      : 'Format URL harus valid dan diawali http:// atau https://.';
  }
  return null;
}

export function validateStoreSettingsFields(input: {
  storeTitle: string;
  slug: string;
  currentSlug?: string;
  slugCheckStatus?: string;
  slugCheckMessage?: string;
  storeSlogan: string;
  officialWebsite?: string;
  socialLinks?: SocialLinkInput[];
  aboutCards?: AboutCardInput[];
}): SettingsValidationOutcome {
  const errors: FieldErrors<string> = {};
  let targetTab: 'general' | 'contact' | 'about' | null = null;
  let firstErrorKey: string | null = null;

  const record = (key: string, msg: string, tab: 'general' | 'contact' | 'about') => {
    errors[key] = msg;
    if (!firstErrorKey) {
      firstErrorKey = key;
      targetTab = tab;
    }
  };

  if (!(input.storeTitle || '').trim()) {
    record('settings_store_title', 'Nama / judul katalog wajib diisi.', 'general');
  }

  const cleanSlug = (input.slug || '').trim().toLowerCase();
  const currentNormalized = (input.currentSlug || '').trim().toLowerCase();
  if (!cleanSlug) {
    record('settings_store_slug', 'ID / tautan katalog wajib diisi.', 'general');
  } else if (
    cleanSlug !== currentNormalized &&
    (input.slugCheckStatus === 'invalid' || input.slugCheckStatus === 'taken')
  ) {
    record(
      'settings_store_slug',
      input.slugCheckMessage || 'ID tautan katalog tidak valid atau sudah terpakai.',
      'general',
    );
  }

  if (!(input.storeSlogan || '').trim()) {
    record('settings_store_slogan', 'Slogan / tagline utama wajib diisi.', 'general');
  }

  const websiteErr = validateOfficialWebsiteField(input.officialWebsite || '');
  if (websiteErr) {
    record('settings_official_website', websiteErr, 'contact');
  }

  if (Array.isArray(input.socialLinks)) {
    input.socialLinks.forEach((link, idx) => {
      const socialErr = validateSocialUrlField(link?.url || '');
      if (socialErr) {
        record(`settings_social_url_${idx}`, socialErr, 'contact');
      }
    });
  }

  if (Array.isArray(input.aboutCards)) {
    input.aboutCards.forEach((card, idx) => {
      if (!(card?.title || '').trim()) {
        record(`settings_about_card_title_${idx}`, 'Judul komitmen wajib diisi.', 'about');
      }
      if (!(card?.content || '').trim()) {
        record(`settings_about_card_content_${idx}`, 'Deskripsi kartu komitmen wajib diisi.', 'about');
      }
    });
  }

  return {
    valid: firstErrorKey === null,
    errors,
    firstErrorKey,
    targetTab,
  };
}

export function safeParseArrayJson<T>(raw: string | undefined | null): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function focusFieldByKey(fieldKey: string, root: ParentNode | null = typeof document !== 'undefined' ? document : null): void {
  if (!root || typeof window === 'undefined') return;
  window.requestAnimationFrame(() => {
    const target = root.querySelector<HTMLElement>(`[data-field-key="${fieldKey}"]`);
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const focusable = target.matches('input, textarea, select, button, [contenteditable="true"]')
      ? target
      : target.querySelector<HTMLElement>('input, textarea, select, [contenteditable="true"], button');
    focusable?.focus?.();
  });
}
