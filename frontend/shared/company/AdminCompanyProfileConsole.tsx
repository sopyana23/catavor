import React, { useEffect, useLayoutEffect, useState, useCallback, useRef } from 'react';
import {
  Building2,
  MapPin,
  Phone,
  MessageSquare,
  Mail,
  Clock,
  Globe,
  Scale,
  Copyright,
  Save,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { resolvePlatformIdentity } from '../platform/companyProfile';
import { normalizeQuickWANumber, applyPhoneInputWithCaret, formatPhoneInputText } from '../whatsapp/quickStoreWhatsApp';

export interface AdminCompanyProfileConsoleProps {
  token: string;
  isDark?: boolean;
  onNotify?: (msg: string, type?: 'success' | 'error') => void;
  apiBaseUrl?: string;
}

interface CompanyFormState {
  store_title: string;
  company_name: string;
  legal_jurisdiction: string;
  company_address: string;
  company_phone: string;
  platform_official_whatsapp: string;
  platform_official_email: string;
  company_operational_hours: string;
  company_website_url: string;
  company_copyright_text: string;
  legal_warning_banner: string;
}

const EMPTY_FORM: CompanyFormState = {
  store_title: 'Catavor',
  company_name: 'PT Catavor Media Digital',
  legal_jurisdiction: 'Hukum Republik Indonesia',
  company_address: '',
  company_phone: '',
  platform_official_whatsapp: '',
  platform_official_email: '',
  company_operational_hours: 'Senin - Jumat, 09:00 - 17:00 WIB',
  company_website_url: '',
  company_copyright_text: '',
  legal_warning_banner: '',
};

export const AdminCompanyProfileConsole: React.FC<AdminCompanyProfileConsoleProps> = ({
  token,
  isDark = false,
  onNotify,
  apiBaseUrl = '/api',
}) => {
  const [form, setForm] = useState<CompanyFormState>(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const onNotifyRef = useRef(onNotify);
  useLayoutEffect(() => {
    onNotifyRef.current = onNotify;
  });
  // Mencegah background re-fetch menimpa teks yang sedang diketik user di form
  const hasEditedRef = useRef(false);
  const loadedSessionKeyRef = useRef('');

  const updateField = useCallback(<K extends keyof CompanyFormState>(key: K, value: CompanyFormState[K]) => {
    hasEditedRef.current = true;
    setForm((prev) => ({ ...prev, [key]: value }));
  }, []);

  const surface = isDark ? '#0f172a' : '#ffffff';
  const cardAlt = isDark ? '#1e293b' : '#f8fafc';
  const inputBg = isDark ? '#0b1220' : '#f8fafc';
  const border = isDark ? 'rgba(255,255,255,0.1)' : '#e2e8f0';
  const inputBorder = isDark ? 'rgba(255,255,255,0.14)' : '#cbd5e1';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textMuted = isDark ? '#94a3b8' : '#475569';
  const accentBg = isDark ? 'rgba(37, 99, 235, 0.14)' : '#eff6ff';
  const accentText = isDark ? '#60a5fa' : '#1d4ed8';

  const loadSettings = useCallback(async (force = false) => {
    setLoading(true);
    try {
      const res = await fetch(`${apiBaseUrl}/admin/settings`, {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      const json = await res.json();
      if (res.ok && json?.success && json?.data && (force || !hasEditedRef.current)) {
        const d = json.data as Record<string, string>;
        hasEditedRef.current = false;
        setForm({
          store_title: d.store_title || 'Catavor',
          company_name: d.company_name || d.legal_entity_name || 'PT Catavor Media Digital',
          legal_jurisdiction: d.legal_jurisdiction || 'Hukum Republik Indonesia',
          company_address: d.company_address || '',
          company_phone: d.company_phone || '',
          platform_official_whatsapp: d.platform_official_whatsapp || d.contact_whatsapp || '',
          platform_official_email: d.platform_official_email || d.contact_email || '',
          company_operational_hours: d.company_operational_hours || 'Senin - Jumat, 09:00 - 17:00 WIB',
          company_website_url: d.company_website_url || '',
          company_copyright_text: d.company_copyright_text || '',
          legal_warning_banner: d.legal_warning_banner || '',
        });
      }
    } catch {
      onNotifyRef.current?.('Gagal memuat profil perusahaan dari server.', 'error');
    } finally {
      setLoading(false);
    }
  }, [apiBaseUrl]);

  useEffect(() => {
    const sessionKey = `${apiBaseUrl}::${token ? 'auth' : 'anon'}`;
    if (loadedSessionKeyRef.current === sessionKey) return;
    loadedSessionKeyRef.current = sessionKey;
    void loadSettings(false);
  }, [apiBaseUrl, token, loadSettings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.store_title.trim() || !form.company_name.trim()) {
      onNotifyRef.current?.('Nama Brand dan Nama Badan Hukum / Perusahaan wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, string> = {
        store_title: form.store_title.trim(),
        company_name: form.company_name.trim(),
        legal_entity_name: form.company_name.trim(),
        legal_jurisdiction: form.legal_jurisdiction.trim() || 'Hukum Republik Indonesia',
        company_address: form.company_address.trim(),
        company_phone: form.company_phone.trim(),
        platform_official_whatsapp: normalizeQuickWANumber(form.platform_official_whatsapp),
        contact_whatsapp: normalizeQuickWANumber(form.platform_official_whatsapp),
        platform_official_email: form.platform_official_email.trim(),
        contact_email: form.platform_official_email.trim(),
        company_operational_hours: form.company_operational_hours.trim(),
        company_website_url: form.company_website_url.trim(),
        company_copyright_text: form.company_copyright_text.trim(),
        legal_warning_banner: form.legal_warning_banner.trim(),
      };
      const res = await fetch(`${apiBaseUrl}/admin/settings`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (res.ok && json?.success) {
        hasEditedRef.current = false;
        onNotifyRef.current?.('Profil perusahaan, kontak resmi, dan identitas legal berhasil diperbarui.', 'success');
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('catavor:refresh-branding'));
          window.dispatchEvent(new CustomEvent('catavor_settings_updated', { detail: payload }));
        }
      } else {
        onNotifyRef.current?.(json?.message || 'Gagal menyimpan profil perusahaan.', 'error');
      }
    } catch {
      onNotifyRef.current?.('Kesalahan jaringan saat menyimpan profil perusahaan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const previewIdentity = resolvePlatformIdentity(form as unknown as Record<string, string>);
  const inputStyle: React.CSSProperties = {
    width: '100%',
    minHeight: '44px',
    padding: '0.6rem 0.85rem',
    borderRadius: '0.65rem',
    border: `1px solid ${inputBorder}`,
    backgroundColor: inputBg,
    color: textPrimary,
    fontSize: '0.84rem',
    outline: 'none',
    boxSizing: 'border-box',
  };

  const labelStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.35rem',
    fontSize: '0.75rem',
    fontWeight: 700,
    color: textMuted,
    marginBottom: '0.35rem',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%' }}>
      {/* Header */}
      <div
        style={{
          padding: '1.1rem 1.25rem',
          borderRadius: '1rem',
          backgroundColor: surface,
          border: `1px solid ${border}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '0.75rem',
              backgroundColor: accentBg,
              color: accentText,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Building2 size={20} strokeWidth={1.75} />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: textPrimary }}>
              Profil Perusahaan, Identitas Legal &amp; Kontak Resmi
            </h3>
            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.76rem', color: textMuted }}>
              Sumber kebenaran tunggal untuk nama PT/badan usaha, alamat kantor, telepon, WhatsApp, email support, hak cipta footer, email sistem, dan kebijakan legal.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadSettings(true)}
          disabled={loading}
          style={{
            minHeight: '44px',
            padding: '0 0.9rem',
            borderRadius: '0.65rem',
            border: `1px solid ${inputBorder}`,
            backgroundColor: cardAlt,
            color: textPrimary,
            fontSize: '0.78rem',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            cursor: loading ? 'not-allowed' : 'pointer',
          }}
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div
          style={{
            padding: '1.25rem',
            borderRadius: '1rem',
            backgroundColor: surface,
            border: `1px solid ${border}`,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '1rem',
          }}
        >
          <div>
            <label style={labelStyle}>
              <Sparkles size={13} />
              <span>Nama Brand Platform *</span>
            </label>
            <input
              type="text"
              value={form.store_title}
              onChange={(e) => updateField('store_title', e.target.value)}
              placeholder="Contoh: Catavor"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>
              <Building2 size={13} />
              <span>Nama Perusahaan / Badan Hukum Resmi *</span>
            </label>
            <input
              type="text"
              value={form.company_name}
              onChange={(e) => updateField('company_name', e.target.value)}
              placeholder="Contoh: PT Nama Perusahaan Anda"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>
              <Scale size={13} />
              <span>Yurisdiksi Hukum</span>
            </label>
            <input
              type="text"
              value={form.legal_jurisdiction}
              onChange={(e) => updateField('legal_jurisdiction', e.target.value)}
              placeholder="Hukum Republik Indonesia"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>
              <MessageSquare size={13} />
              <span>WhatsApp Bantuan Resmi (08 atau +62)</span>
            </label>
            <input
              type="tel"
              inputMode="tel"
              value={formatPhoneInputText(form.platform_official_whatsapp)}
              onChange={(e) => {
                applyPhoneInputWithCaret(e.currentTarget, e.target.value, (formatted) =>
                  updateField('platform_official_whatsapp', formatted.replace(/[^0-9]/g, ''))
                );
              }}
              placeholder="62 811 2202 27"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>
              <Mail size={13} />
              <span>Email Support &amp; Kepatuhan Resmi</span>
            </label>
            <input
              type="email"
              value={form.platform_official_email}
              onChange={(e) => updateField('platform_official_email', e.target.value)}
              placeholder="support@domainanda.com"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>
              <Phone size={13} />
              <span>Nomor Telepon Kantor (Opsional)</span>
            </label>
            <input
              type="tel"
              inputMode="tel"
              value={form.company_phone}
              onChange={(e) => {
                const rawVal = e.target.value;
                if (/^[0-9\s+]*$/.test(rawVal)) {
                  applyPhoneInputWithCaret(e.currentTarget, rawVal, (formatted) =>
                    updateField('company_phone', formatted)
                  );
                } else {
                  updateField('company_phone', rawVal);
                }
              }}
              placeholder="Contoh: 021 555 0123 atau (021) 555 0123"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>
              <Clock size={13} />
              <span>Jam Operasional Layanan</span>
            </label>
            <input
              type="text"
              value={form.company_operational_hours}
              onChange={(e) => updateField('company_operational_hours', e.target.value)}
              placeholder="Senin - Jumat, 09:00 - 17:00 WIB"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>
              <Globe size={13} />
              <span>Website Utama Perusahaan</span>
            </label>
            <input
              type="text"
              value={form.company_website_url}
              onChange={(e) => updateField('company_website_url', e.target.value)}
              placeholder="https://domainanda.com"
              style={inputStyle}
            />
          </div>

          <div style={{ gridColumn: '1 / -1' }}>
            <label style={labelStyle}>
              <MapPin size={13} />
              <span>Alamat Kantor / Domisili Resmi Perusahaan</span>
            </label>
            <textarea
              rows={2}
              value={form.company_address}
              onChange={(e) => updateField('company_address', e.target.value)}
              placeholder="Alamat lengkap kantor operasional / korespondensi legal..."
              style={{ ...inputStyle, minHeight: '64px', resize: 'vertical' }}
            />
          </div>

          <div style={{ gridColumn: '1 / -1' }}>
            <label style={labelStyle}>
              <Copyright size={13} />
              <span>Teks Hak Cipta Footer &amp; Email (Kosongkan untuk otomatis dari Brand + Perusahaan)</span>
            </label>
            <input
              type="text"
              value={form.company_copyright_text}
              onChange={(e) => updateField('company_copyright_text', e.target.value)}
              placeholder={previewIdentity.copyrightText}
              style={inputStyle}
            />
          </div>

          <div style={{ gridColumn: '1 / -1' }}>
            <label style={labelStyle}>
              <ShieldAlert size={13} />
              <span>Banner Peringatan Kepatuhan Global</span>
            </label>
            <textarea
              rows={2}
              value={form.legal_warning_banner}
              onChange={(e) => updateField('legal_warning_banner', e.target.value)}
              placeholder="Teks peringatan kepatuhan resmi yang tampil di halaman legal..."
              style={{ ...inputStyle, minHeight: '64px', resize: 'vertical' }}
            />
          </div>
        </div>

        {/* Live Token Preview Callout */}
        <div
          style={{
            padding: '1rem 1.2rem',
            borderRadius: '0.85rem',
            backgroundColor: cardAlt,
            border: `1px solid ${border}`,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.4rem',
          }}
        >
          <span style={{ fontSize: '0.72rem', fontWeight: 800, color: accentText, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Pratinjau Output Footer &amp; Variabel Dinamis
          </span>
          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: textPrimary }}>
            {previewIdentity.copyrightText}
          </div>
          <div style={{ fontSize: '0.75rem', color: textMuted }}>
            Token siap pakai di Master FAQ &amp; Kebijakan: <code>{'{{brand_name}}'}</code>, <code>{'{{company_name}}'}</code>, <code>{'{{company_address}}'}</code>, <code>{'{{official_whatsapp}}'}</code>, <code>{'{{official_email}}'}</code>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="submit"
            disabled={saving || loading}
            style={{
              minHeight: '46px',
              padding: '0.7rem 1.5rem',
              borderRadius: '0.75rem',
              border: 'none',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              fontSize: '0.84rem',
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              cursor: saving || loading ? 'not-allowed' : 'pointer',
              opacity: saving || loading ? 0.7 : 1,
            }}
          >
            <Save size={16} strokeWidth={1.75} />
            <span>{saving ? 'Menyimpan...' : 'Simpan Profil Perusahaan & Kontak'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

export default AdminCompanyProfileConsole;
