import React from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Globe,
  Info,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  Wifi
} from 'lucide-react';
import type { CustomDomainQuotaState } from '../../../shared/custom-domain/CustomDomainSettingsPanel';

export interface DesktopCustomDomainGuidePanelProps {
  storeSlug: string;
  quota: CustomDomainQuotaState | null;
}

export const DesktopCustomDomainGuidePanel: React.FC<DesktopCustomDomainGuidePanelProps> = ({
  storeSlug,
  quota
}) => {
  const isPlanEligible = Boolean(quota?.plan?.has_custom_domain) && quota?.plan_status !== 'expired';
  const savedDomain = (quota?.custom_domain || '').trim();
  const domainStatus = quota?.custom_domain_status || 'none';
  const isActive = isPlanEligible && Boolean(savedDomain) && domainStatus === 'active';
  const currentSlug = (quota?.store_slug || storeSlug || 'toko-anda').trim();

  const steps = [
    {
      label: 'Paket Pro Bisnis Aktif',
      detail: isPlanEligible
        ? `Aktif (${quota?.plan?.name || 'Pro Bisnis'})`
        : 'Tersedia di paket Pro Bisnis',
      done: isPlanEligible,
      locked: !isPlanEligible
    },
    {
      label: 'Daftarkan Nama Domain',
      detail: savedDomain ? savedDomain : 'Masukkan root domain atau subdomain bisnis',
      done: isPlanEligible && Boolean(savedDomain),
      locked: !isPlanEligible
    },
    {
      label: 'Verifikasi Record DNS',
      detail: isActive
        ? 'DNS terverifikasi ke server Catavor'
        : savedDomain
          ? 'Menunggu propagasi TXT & CNAME/A'
          : 'Pasang TXT & CNAME/A di panel registrar',
      done: isActive,
      locked: !isPlanEligible
    },
    {
      label: 'SSL HTTPS Otomatis',
      detail: isActive
        ? 'Sertifikat TLS aktif & diperbarui otomatis'
        : 'Terbit otomatis 1–5 menit setelah DNS valid',
      done: isActive,
      locked: !isPlanEligible
    }
  ];

  const completedCount = steps.filter((s) => s.done).length;
  const progressPct = Math.round((completedCount / steps.length) * 100);

  const bestPractices = [
    {
      icon: Layers,
      title: 'Root Domain vs Subdomain',
      desc: 'Gunakan subdomain (misal katalog.brandanda.com) jika domain utama sudah dipakai website lain. Pakai root domain (brandanda.com) jika etalase Catavor adalah web utama bisnis.'
    },
    {
      icon: ShieldCheck,
      title: 'Cloudflare: DNS Only Saat Verifikasi',
      desc: 'Jika memakai Cloudflare, setel status Proxy ke DNS Only (awan abu-abu) sampai verifikasi DNS & sertifikat SSL HTTPS berstatus Aktif.'
    },
    {
      icon: Wifi,
      title: 'Hindari Record Bentrok',
      desc: 'Hapus record A, AAAA, atau CNAME lama pada host yang sama (@ atau subdomain terkait) agar trafik tidak terbagi ke server lama.'
    },
    {
      icon: Clock,
      title: 'Estimasi Propagasi DNS',
      desc: 'Perubahan DNS di registrar (Cloudflare, Niagahoster, Rumahweb, Hostinger, GoDaddy) umumnya aktif dalam 5–30 menit, maksimal 24 jam sesuai TTL.'
    }
  ];

  return (
    <aside
      aria-label="Panduan dan best practice custom domain"
      style={{
        position: 'sticky',
        top: '82px',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem'
      }}
    >
      {/* Card 1: Activation Progress & Safe Fallback */}
      <div
        className="glass-panel"
        style={{
          borderRadius: '1rem',
          border: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-card)',
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            padding: '0.72rem 1.05rem',
            borderBottom: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-deep)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem'
          }}
        >
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              color: 'var(--text-secondary)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem'
            }}
          >
            <Globe size={13} style={{ color: 'var(--primary)' }} />
            Alur Aktivasi Domain
          </span>
          <span
            style={{
              fontSize: '0.7rem',
              fontWeight: 800,
              color: isActive ? 'var(--status-success-text, #047857)' : 'var(--primary-strong, var(--primary))'
            }}
          >
            {completedCount}/{steps.length}
          </span>
        </div>

        <div style={{ padding: '1rem 1.1rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
          <div style={{ height: '6px', borderRadius: '999px', backgroundColor: 'var(--bg-deep)', overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${progressPct}%`,
                borderRadius: '999px',
                backgroundColor: isActive ? '#10b981' : 'var(--primary)',
                transition: 'width 0.25s ease'
              }}
            />
          </div>

          <ol
            style={{
              listStyle: 'none',
              margin: 0,
              padding: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: '0.68rem'
            }}
          >
            {steps.map((step, idx) => (
              <li
                key={step.label}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.6rem'
                }}
              >
                <div style={{ marginTop: '0.1rem', flexShrink: 0 }}>
                  {step.done ? (
                    <CheckCircle2 size={15} style={{ color: '#10b981' }} />
                  ) : step.locked && idx === 0 ? (
                    <Lock size={14} style={{ color: '#d97706' }} />
                  ) : (
                    <Circle size={15} style={{ color: 'var(--text-muted)', opacity: 0.6 }} />
                  )}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      color: step.done ? 'var(--text-primary)' : 'var(--text-secondary)',
                      lineHeight: 1.3
                    }}
                  >
                    {idx + 1}. {step.label}
                  </div>
                  <div
                    style={{
                      fontSize: '0.71rem',
                      color: 'var(--text-muted)',
                      lineHeight: 1.4,
                      marginTop: '0.12rem',
                      wordBreak: 'break-word'
                    }}
                  >
                    {step.detail}
                  </div>
                </div>
              </li>
            ))}
          </ol>

          {/* Safe Fallback Notice */}
          <div
            style={{
              marginTop: '0.15rem',
              padding: '0.7rem 0.8rem',
              borderRadius: '0.65rem',
              backgroundColor: 'var(--bg-deep)',
              border: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.5rem'
            }}
          >
            <Info size={14} style={{ color: 'var(--primary)', flexShrink: 0, marginTop: '2px' }} />
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.48 }}>
              Tautan bawaan{' '}
              <code style={{ fontWeight: 700, color: 'var(--text-primary)' }}>catavor.com/{currentSlug}</code>{' '}
              tetap aktif sebagai cadangan aman meskipun Custom Domain sudah terhubung.
            </div>
          </div>
        </div>
      </div>

      {/* Card 2: Practical DNS & Domain Best Practices */}
      <div
        className="glass-panel"
        style={{
          padding: '1.05rem 1.1rem',
          borderRadius: '1rem',
          border: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-card)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.8rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <Sparkles size={15} style={{ color: 'var(--primary)', flexShrink: 0 }} />
          <strong style={{ fontSize: '0.84rem', color: 'var(--text-primary)' }}>
            Best Practice Domain &amp; DNS
          </strong>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.72rem' }}>
          {bestPractices.map((bp) => {
            const Icon = bp.icon;
            return (
              <div
                key={bp.title}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.6rem',
                  padding: '0.65rem 0.75rem',
                  borderRadius: '0.68rem',
                  backgroundColor: 'var(--bg-deep)',
                  border: '1px solid var(--border-light)'
                }}
              >
                <div
                  style={{
                    width: '26px',
                    height: '26px',
                    borderRadius: '0.48rem',
                    backgroundColor: 'var(--primary-glow)',
                    color: 'var(--primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    marginTop: '0.05rem'
                  }}
                >
                  <Icon size={13} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.15rem' }}>
                    {bp.title}
                  </div>
                  <p style={{ margin: 0, fontSize: '0.71rem', color: 'var(--text-secondary)', lineHeight: 1.48 }}>
                    {bp.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
};

export default DesktopCustomDomainGuidePanel;
