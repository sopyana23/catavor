import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Copy,
  FileCode,
  HelpCircle,
  Info,
  Server,
  ShieldCheck,
} from 'lucide-react';

export interface CustomDomainDnsGuideProps {
  variant: 'desktop' | 'tablet' | 'mobile';
  savedDomain: string;
  isApex: boolean;
  routingHostLabel: string;
  txtHostLabel: string;
  txtValue: string;
  edgeIP: string;
  cnameTarget: string;
  copiedField: string | null;
  onCopy: (key: string, value: string) => void;
}

type ProviderTab = 'cloudflare' | 'registrar';

interface TroubleshootingItem {
  id: string;
  question: string;
  answer: string;
}

export const CustomDomainDnsGuide: React.FC<CustomDomainDnsGuideProps> = ({
  variant,
  savedDomain,
  isApex,
  routingHostLabel,
  txtHostLabel,
  txtValue,
  edgeIP,
  cnameTarget,
  copiedField,
  onCopy,
}) => {
  const [provider, setProvider] = useState<ProviderTab>('cloudflare');
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  const isMobile = variant === 'mobile';
  const displayDomain = savedDomain || (isApex ? 'brandanda.id' : 'katalog.brandanda.id');
  const effectiveEdgeIP = edgeIP || '168.110.196.231';

  // For registrar panels (non-Cloudflare), apex domains MUST use A record -> edgeIP.
  const registrarRouteType = isApex || !cnameTarget ? 'A' : 'CNAME';
  const registrarRouteTarget = isApex ? effectiveEdgeIP : cnameTarget || effectiveEdgeIP;

  // For Cloudflare, A -> edgeIP with DNS Only works reliably for both apex & subdomains.
  const cloudflareRouteType = isApex ? (edgeIP ? 'A' : 'CNAME') : 'CNAME';
  const cloudflareRouteTarget = isApex ? (edgeIP || cnameTarget) : (cnameTarget || effectiveEdgeIP);

  const routeType = provider === 'cloudflare' ? cloudflareRouteType : registrarRouteType;
  const routeTarget = provider === 'cloudflare' ? cloudflareRouteTarget : registrarRouteTarget;

  const troubleshootingItems: TroubleshootingItem[] = [
    {
      id: 'apex_invalid',
      question: 'Host "@" ditolak atau muncul error "invalid" saat menambah CNAME',
      answer:
        'Standar DNS pada panel registrar tradisional (seperti IDwebhost, Niagahoster, DomaiNesia, atau Rumahweb) memang melarang CNAME pada root domain "@". Pastikan Jenis Record diubah ke "A", Host diisi "@" (atau dikosongkan sesuai aturan panel), dan Alamat diisi IP server ' +
        effectiveEdgeIP +
        '.',
    },
    {
      id: 'txt_missing',
      question: 'Record TXT sudah dimasukkan tetapi verifikasi DNS masih belum terdeteksi',
      answer:
        'Periksa dua hal: (1) Jangan menulis ulang nama domain di belakang Host jika panel DNS otomatis menambahkannya — isi cukup "' +
        txtHostLabel +
        '" agar tidak menjadi dobel (misal "_catavor-verify.' +
        displayDomain +
        '.' +
        displayDomain +
        '"). (2) Pastikan Nameserver domain benar-benar mengarah ke penyedia DNS tempat Anda mengedit record (misal Cloudflare jika pakai Cloudflare, atau NS bawaan registrar jika pakai Kelola DNS registrar).',
    },
    {
      id: 'ssl_pending',
      question: 'Status sudah "Aktif & Terverifikasi" tapi website belum terbuka / error SSL',
      answer:
        'Sertifikat HTTPS otomatis (Let\'s Encrypt) diterbitkan tepat pada akses pertama ke https://' +
        displayDomain +
        ' dan membutuhkan 15–60 detik. Jika memakai Cloudflare Proxy (awan oranye), pastikan mode SSL/TLS di Cloudflare disetel ke "Full" atau "Full (Strict)" (hindari mode "Flexible" agar tidak looping redirect), lalu muat ulang halaman di tab Incognito.',
    },
  ];

  const renderCopyButton = (key: string, val: string, title: string) => (
    <button
      type="button"
      onClick={() => onCopy(key, val)}
      title={title}
      style={{
        minWidth: '34px',
        minHeight: '34px',
        padding: '0 0.45rem',
        borderRadius: '0.4rem',
        backgroundColor: copiedField === key ? 'rgba(16, 185, 129, 0.14)' : 'var(--bg-deep)',
        border: `1px solid ${copiedField === key ? 'rgba(16, 185, 129, 0.35)' : 'var(--border-light)'}`,
        color: copiedField === key ? '#10b981' : 'var(--primary)',
        cursor: 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.25rem',
        fontSize: '0.7rem',
        fontWeight: 700,
        flexShrink: 0,
      }}
    >
      {copiedField === key ? <Check size={13} /> : <Copy size={13} />}
      <span>{copiedField === key ? 'Tersalin' : 'Salin'}</span>
    </button>
  );

  return (
    <div
      style={{
        padding: isMobile ? '0.95rem' : '1.2rem',
        borderRadius: '0.8rem',
        backgroundColor: 'var(--bg-deep)',
        border: '1px solid var(--border-light)',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.95rem',
      }}
    >
      {/* Guide Header */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
        <h4
          style={{
            margin: 0,
            fontSize: isMobile ? '0.88rem' : '0.96rem',
            fontWeight: 800,
            color: 'var(--text-primary)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
          }}
        >
          <FileCode size={17} style={{ color: 'var(--primary)', flexShrink: 0 }} />
          <span>Panduan Pengaturan DNS Lengkap</span>
        </h4>
        <p style={{ fontSize: isMobile ? '0.73rem' : '0.79rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.55 }}>
          Pilih penyedia DNS yang mengelola domain <strong>{displayDomain}</strong> agar petunjuk tipe record dan
          konfigurasinya akurat sesuai panel Anda:
        </p>
      </div>

      {/* Segmented Provider Tabs: Cloudflare vs Registrar Non-Cloudflare */}
      <div
        role="tablist"
        aria-label="Pilih Penyedia DNS"
        style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr',
          gap: '0.55rem',
        }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={provider === 'cloudflare'}
          onClick={() => setProvider('cloudflare')}
          style={{
            minHeight: '48px',
            padding: '0.6rem 0.85rem',
            borderRadius: '0.6rem',
            border: `1.5px solid ${provider === 'cloudflare' ? 'var(--primary)' : 'var(--border-light)'}`,
            backgroundColor: provider === 'cloudflare' ? 'color-mix(in srgb, var(--primary) 11%, var(--bg-card))' : 'var(--bg-card)',
            color: provider === 'cloudflare' ? 'var(--primary)' : 'var(--text-primary)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            textAlign: 'left',
          }}
        >
          <Cloud size={18} style={{ color: provider === 'cloudflare' ? 'var(--primary)' : 'var(--text-muted)', flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 800 }}>Menggunakan Cloudflare</div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', lineHeight: 1.3 }}>
              DNS dikelola di dashboard Cloudflare (direkomendasikan)
            </div>
          </div>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={provider === 'registrar'}
          onClick={() => setProvider('registrar')}
          style={{
            minHeight: '48px',
            padding: '0.6rem 0.85rem',
            borderRadius: '0.6rem',
            border: `1.5px solid ${provider === 'registrar' ? 'var(--primary)' : 'var(--border-light)'}`,
            backgroundColor: provider === 'registrar' ? 'color-mix(in srgb, var(--primary) 11%, var(--bg-card))' : 'var(--bg-card)',
            color: provider === 'registrar' ? 'var(--primary)' : 'var(--text-primary)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            textAlign: 'left',
          }}
        >
          <Server size={18} style={{ color: provider === 'registrar' ? 'var(--primary)' : 'var(--text-muted)', flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 800 }}>Tanpa Cloudflare (Panel Registrar)</div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', lineHeight: 1.3 }}>
              IDwebhost, Niagahoster, DomaiNesia, Rumahweb, cPanel
            </div>
          </div>
        </button>
      </div>

      {/* DNS Records Specification Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
        <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-primary)' }}>
          Data Record DNS yang Wajib Ditambahkan
        </div>

        {/* Record 1: TXT Ownership Verification */}
        {txtValue ? (
          <div
            style={{
              padding: '0.85rem 0.95rem',
              borderRadius: '0.65rem',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-light)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.55rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.35rem' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--primary)' }}>
                1. Record TXT Verifikasi Kepemilikan Domain
              </span>
              <span
                style={{
                  fontSize: '0.66rem',
                  fontWeight: 700,
                  padding: '0.12rem 0.45rem',
                  borderRadius: '999px',
                  backgroundColor: 'var(--bg-deep)',
                  border: '1px solid var(--border-light)',
                  color: 'var(--text-secondary)',
                }}
              >
                TTL: Auto / Default
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : '90px 1fr',
                gap: '0.45rem 0.75rem',
                fontSize: '0.76rem',
                alignItems: 'center',
              }}
            >
              <span style={{ color: 'var(--text-muted)', fontWeight: 700 }}>Tipe / Type</span>
              <div>
                <code style={{ fontWeight: 800, color: 'var(--text-primary)' }}>TXT</code>
              </div>

              <span style={{ color: 'var(--text-muted)', fontWeight: 700 }}>
                {provider === 'cloudflare' ? 'Name' : 'Nama Host'}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                <code style={{ wordBreak: 'break-all', fontWeight: 700, color: 'var(--text-primary)' }}>{txtHostLabel}</code>
                {renderCopyButton('txt_host', txtHostLabel, 'Salin Host TXT')}
              </div>

              <span style={{ color: 'var(--text-muted)', fontWeight: 700 }}>
                {provider === 'cloudflare' ? 'Content' : 'Alamat / Value'}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                <code style={{ wordBreak: 'break-all', fontWeight: 700, color: 'var(--text-primary)' }}>{txtValue}</code>
                {renderCopyButton('txt_val', txtValue, 'Salin Value TXT')}
              </div>
            </div>

            <div style={{ fontSize: '0.69rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
              Catatan: Isi kolom Host hanya dengan <code>{txtHostLabel}</code> (panel DNS otomatis menambahkan akhiran{' '}
              <code>.{displayDomain}</code>).
            </div>
          </div>
        ) : (
          <div
            style={{
              padding: '0.75rem 0.9rem',
              borderRadius: '0.6rem',
              backgroundColor: 'var(--bg-card)',
              border: '1px dashed var(--border-light)',
              fontSize: '0.74rem',
              color: 'var(--text-secondary)',
            }}
          >
            Simpan nama domain Anda terlebih dahulu untuk menghasilkan token verifikasi TXT unik.
          </div>
        )}

        {/* Record 2: Traffic Routing */}
        <div
          style={{
            padding: '0.85rem 0.95rem',
            borderRadius: '0.65rem',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-light)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.55rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.35rem' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--primary)' }}>
              {txtValue ? '2. ' : ''}Record Pengarah Trafik ({isApex ? 'Domain Utama / Root' : 'Subdomain'})
            </span>
            {provider === 'cloudflare' && (
              <span
                style={{
                  fontSize: '0.66rem',
                  fontWeight: 800,
                  padding: '0.12rem 0.5rem',
                  borderRadius: '999px',
                  backgroundColor: 'rgba(100, 116, 139, 0.14)',
                  border: '1px solid rgba(100, 116, 139, 0.35)',
                  color: 'var(--text-secondary)',
                }}
              >
                Proxy Status: DNS Only (Awan Abu-abu)
              </span>
            )}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: isMobile ? '1fr' : '90px 1fr',
              gap: '0.45rem 0.75rem',
              fontSize: '0.76rem',
              alignItems: 'center',
            }}
          >
            <span style={{ color: 'var(--text-muted)', fontWeight: 700 }}>Tipe / Type</span>
            <div>
              <code style={{ fontWeight: 800, color: 'var(--primary)' }}>{routeType}</code>
            </div>

            <span style={{ color: 'var(--text-muted)', fontWeight: 700 }}>
              {provider === 'cloudflare' ? 'Name' : 'Nama Host'}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
              <code style={{ wordBreak: 'break-all', fontWeight: 700, color: 'var(--text-primary)' }}>{routingHostLabel}</code>
              {renderCopyButton('route_host', routingHostLabel, 'Salin Host Routing')}
            </div>

            <span style={{ color: 'var(--text-muted)', fontWeight: 700 }}>
              {routeType === 'A' ? 'Alamat IPv4' : 'Target / Value'}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
              <code style={{ wordBreak: 'break-all', fontWeight: 700, color: 'var(--text-primary)' }}>{routeTarget}</code>
              {renderCopyButton('route_target', routeTarget, 'Salin Target DNS')}
            </div>
          </div>

          {provider === 'registrar' && isApex && (
            <div
              style={{
                padding: '0.55rem 0.7rem',
                borderRadius: '0.5rem',
                backgroundColor: 'rgba(245, 158, 11, 0.08)',
                border: '1px solid rgba(245, 158, 11, 0.25)',
                color: 'var(--text-secondary)',
                fontSize: '0.7rem',
                lineHeight: 1.5,
                display: 'flex',
                gap: '0.45rem',
                alignItems: 'flex-start',
              }}
            >
              <AlertTriangle size={14} style={{ color: '#f59e0b', flexShrink: 0, marginTop: '2px' }} />
              <span>
                <strong>Penting untuk Domain Root (<code>@</code>):</strong> Registrar tradisional (seperti IDwebhost/Niagahoster)
                menolak tipe CNAME pada host <code>@</code>. Gunakan tipe <strong>A Record</strong> ke IP{' '}
                <code>{effectiveEdgeIP}</code>, dan hapus A/CNAME lama yang masih mengarah ke IP parkir registrar.
              </span>
            </div>
          )}

          {provider === 'cloudflare' && (
            <div
              style={{
                padding: '0.55rem 0.7rem',
                borderRadius: '0.5rem',
                backgroundColor: 'color-mix(in srgb, var(--primary) 8%, var(--bg-card))',
                border: '1px solid color-mix(in srgb, var(--primary) 28%, var(--border-light))',
                color: 'var(--text-secondary)',
                fontSize: '0.7rem',
                lineHeight: 1.5,
                display: 'flex',
                gap: '0.45rem',
                alignItems: 'flex-start',
              }}
            >
              <Info size={14} style={{ color: 'var(--primary)', flexShrink: 0, marginTop: '2px' }} />
              <span>
                <strong>Aturan Proxy &amp; SSL Cloudflare:</strong> Wajib matikan proxy ke <strong>DNS Only (awan abu-abu)</strong>{' '}
                terlebih dahulu agar verifikasi DNS &amp; sertifikat HTTPS otomatis berhasil. Jika nanti mengaktifkan Proxy
                (awan oranye), pastikan tab <strong>SSL/TLS</strong> Cloudflare memakai mode <strong>Full</strong> atau{' '}
                <strong>Full (Strict)</strong> — jangan pernah mode <em>Flexible</em>.
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Step-by-step Instructions matching selected provider */}
      <div
        style={{
          padding: '0.85rem 0.95rem',
          borderRadius: '0.65rem',
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-light)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.6rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)' }}>
          <ShieldCheck size={15} style={{ color: '#10b981', flexShrink: 0 }} />
          <span>
            {provider === 'cloudflare'
              ? 'Langkah Setting via Cloudflare (Estimasi 2–10 Menit)'
              : 'Langkah Setting via Panel Registrar / Non-Cloudflare (Estimasi 5–30 Menit)'}
          </span>
        </div>

        {provider === 'cloudflare' ? (
          <ol
            style={{
              margin: 0,
              paddingLeft: '1.15rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.42rem',
              fontSize: '0.73rem',
              color: 'var(--text-secondary)',
              lineHeight: 1.5,
            }}
          >
            <li>
              Login ke <strong>dash.cloudflare.com</strong> lalu pilih domain <code>{displayDomain}</code> (jika belum ditambahkan,
              klik <em>Add a Site</em> plan Free dan ganti Nameserver di registrar domain Anda ke 2 Nameserver Cloudflare).
            </li>
            <li>
              Buka menu <strong>DNS / Records</strong>. Jika masih ada record <code>A</code> atau <code>CNAME</code> lama untuk host{' '}
              <code>{routingHostLabel}</code> yang mengarah ke server lama/parkir, hapus terlebih dahulu.
            </li>
            <li>
              Tambahkan <strong>Record TXT</strong> dan <strong>Record {routeType}</strong> persis seperti kotak di atas dengan status
              Proxy <strong>DNS Only (awan abu-abu)</strong>, lalu klik Save.
            </li>
            <li>
              (Opsional untuk <code>www</code>) Bila ingin alamat <code>www.{displayDomain}</code> ikut aktif, tambahkan{' '}
              <code>A</code> record Name <code>www</code> ke <code>{effectiveEdgeIP}</code> (DNS Only).
            </li>
            <li>
              Kembali ke halaman ini, klik tombol <strong>Verifikasi DNS Sekarang</strong>. Setelah status hijau, akses{' '}
              <code>https://{displayDomain}</code> dan tunggu 15–60 detik pertama saat sertifikat SSL Let&apos;s Encrypt diterbitkan otomatis.
            </li>
          </ol>
        ) : (
          <ol
            style={{
              margin: 0,
              paddingLeft: '1.15rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.42rem',
              fontSize: '0.73rem',
              color: 'var(--text-secondary)',
              lineHeight: 1.5,
            }}
          >
            <li>
              Login ke panel member registrar domain Anda (misal IDwebhost, Niagahoster, DomaiNesia, atau Rumahweb), buka detail
              domain <code>{displayDomain}</code>, lalu pastikan <strong>Nameserver</strong> memakai Nameserver bawaan DNS Management registrar.
            </li>
            <li>
              Masuk ke menu <strong>Kelola DNS / DNS Management / Zone Editor</strong> dan hapus record <code>A</code> atau{' '}
              <code>CNAME</code> lama pada host <code>{routingHostLabel}</code> bila masih mengarah ke IP parkir/hosting lama.
            </li>
            <li>
              Klik <strong>Add Record</strong> untuk <strong>Record TXT</strong> dengan Host <code>{txtHostLabel}</code> dan
              Alamat/Value dari kolom di atas (jangan tulis ulang <code>.{displayDomain}</code> bila panel otomatis menambahkannya).
            </li>
            <li>
              Klik <strong>Add Record</strong> lagi untuk <strong>Record {routeType}</strong> dengan Host{' '}
              <code>{routingHostLabel}</code> {isApex ? '(atau kosongkan bila panel mewajibkan kosong untuk domain utama) ' : ''}dan target{' '}
              <code>{routeTarget}</code>.
            </li>
            <li>
              Tunggu propagasi 5–30 menit, lalu klik <strong>Verifikasi DNS Sekarang</strong>. Bila berhasil hijau, buka{' '}
              <code>https://{displayDomain}</code> dan tunggu 15–60 detik pada kunjungan pertama untuk penerbitan SSL HTTPS otomatis.
            </li>
          </ol>
        )}

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            fontSize: '0.7rem',
            color: '#10b981',
            fontWeight: 700,
            paddingTop: '0.2rem',
          }}
        >
          <CheckCircle2 size={14} style={{ flexShrink: 0 }} />
          <span>URL etalase di custom domain akan tetap bersih di root (/) tanpa menampilkan akhiran slug toko.</span>
        </div>
      </div>

      {/* Troubleshooting Accordion */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-primary)' }}>
          <HelpCircle size={15} style={{ color: 'var(--primary)', flexShrink: 0 }} />
          <span>Solusi Kendala Umum</span>
        </div>

        {troubleshootingItems.map((item) => {
          const isOpen = openFaqId === item.id;
          return (
            <div
              key={item.id}
              style={{
                borderRadius: '0.55rem',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-light)',
                overflow: 'hidden',
              }}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                style={{
                  width: '100%',
                  minHeight: '44px',
                  padding: '0.6rem 0.85rem',
                  backgroundColor: 'transparent',
                  border: 'none',
                  color: 'var(--text-primary)',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  textAlign: 'left',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                }}
              >
                <span>{item.question}</span>
                {isOpen ? <ChevronUp size={15} style={{ flexShrink: 0, color: 'var(--text-muted)' }} /> : <ChevronDown size={15} style={{ flexShrink: 0, color: 'var(--text-muted)' }} />}
              </button>
              {isOpen && (
                <div
                  style={{
                    padding: '0 0.85rem 0.75rem',
                    fontSize: '0.72rem',
                    color: 'var(--text-secondary)',
                    lineHeight: 1.55,
                    borderTop: '1px solid var(--border-light)',
                    paddingTop: '0.6rem',
                  }}
                >
                  {item.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
