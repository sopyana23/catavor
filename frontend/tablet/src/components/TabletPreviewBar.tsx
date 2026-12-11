import React from 'react';
import { ExternalLink, Eye, LayoutDashboard, Link2 } from 'lucide-react';
import { buildCanonicalStoreURL, buildPublicStorePath } from '../../../shared/custom-domain/hostContext';

export interface TabletPreviewBarProps {
  slug: string;
  settings?: any;
  selectedItemId?: number | null;
  isCompact?: boolean;
  onBackToAdmin?: () => void;
  onToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const TabletPreviewBar: React.FC<TabletPreviewBarProps> = ({
  slug,
  settings,
  selectedItemId = null,
  isCompact = false,
  onBackToAdmin,
  onToast,
}) => {
  const canonicalUrl = slug
    ? buildCanonicalStoreURL(slug, settings?.custom_domain, settings?.custom_domain_status)
    : (typeof window !== 'undefined' ? window.location.origin : '/');
  const shareUrl = selectedItemId && slug ? `${canonicalUrl}?item=${selectedItemId}` : canonicalUrl;
  const publicHref = slug
    ? (selectedItemId ? `${buildPublicStorePath(slug)}?item=${selectedItemId}` : buildPublicStorePath(slug))
    : '/';

  const isSuspended = Boolean(settings?.is_suspended || settings?.dormancy_status === 'suspended');
  const isWarning = settings?.dormancy_status === 'warning_1' || settings?.dormancy_status === 'warning_2';

  return (
    <aside
      aria-label="Mode Pratinjau Publik"
      className="tablet-preview-bar"
      style={{
        width: '100%',
        backgroundColor: 'var(--bg-card)',
        borderBottom: '1px solid var(--border-light)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
      }}
    >
      <div
        style={{
          maxWidth: '1024px',
          margin: '0 auto',
          padding: isCompact ? '0.35rem 1rem' : '0.4rem 1.5rem',
          minHeight: '48px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.65rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
          <span
            style={{
              width: '26px',
              height: '26px',
              borderRadius: '50%',
              backgroundColor: 'var(--primary-glow)',
              border: '1px solid var(--border-light)',
              color: 'var(--primary-strong, var(--primary))',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Eye size={14} />
          </span>
          <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
            {isCompact ? 'Pratinjau' : 'Mode Pratinjau'}
          </span>
          <span
            style={{
              fontSize: '0.68rem',
              fontWeight: 700,
              padding: '0.14rem 0.5rem',
              borderRadius: '999px',
              backgroundColor: isSuspended
                ? 'rgba(239, 68, 68, 0.14)'
                : isWarning
                  ? 'rgba(245, 158, 11, 0.14)'
                  : 'var(--primary-glow)',
              color: isSuspended ? '#ef4444' : isWarning ? '#d97706' : 'var(--primary-strong, var(--primary))',
              border: '1px solid var(--border-light)',
              whiteSpace: 'nowrap',
            }}
          >
            {isSuspended ? 'Ditangguhkan' : isWarning ? 'Peringatan' : 'Tayang Publik'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(shareUrl)
                .then(() => onToast?.('Tautan publik disalin (aman dibagikan ke pembeli)', 'success'))
                .catch(() => onToast?.(`Tautan publik: ${shareUrl}`, 'info'));
            }}
            aria-label="Salin Link Publik"
            title="Salin Tautan Halaman Publik"
            style={{
              minWidth: '44px',
              minHeight: '44px',
              padding: isCompact ? '0 0.65rem' : '0 0.8rem',
              borderRadius: '10px',
              border: '1px solid var(--border-light)',
              backgroundColor: 'var(--bg-card-hover)',
              color: 'var(--text-secondary)',
              fontSize: '0.75rem',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.35rem',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            <Link2 size={14} />
            {!isCompact && <span>Salin Publik</span>}
          </button>

          <a
            href={publicHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Buka Halaman Publik Asli"
            title="Buka Halaman Publik Asli (Tanpa Mode Pratinjau)"
            style={{
              minWidth: '44px',
              minHeight: '44px',
              padding: isCompact ? '0 0.65rem' : '0 0.85rem',
              borderRadius: '10px',
              border: '1px solid var(--border-light)',
              backgroundColor: 'var(--bg-card-hover)',
              color: 'var(--text-primary)',
              fontSize: '0.75rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.35rem',
              textDecoration: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            <ExternalLink size={14} />
            <span>{isCompact ? 'Publik' : 'Buka Publik'}</span>
          </a>

          {onBackToAdmin && (
            <button
              type="button"
              onClick={onBackToAdmin}
              aria-label="Kembali ke Dashboard Admin"
              title="Kembali ke Panel Admin"
              style={{
                minHeight: '44px',
                padding: isCompact ? '0 0.85rem' : '0 1rem',
                borderRadius: '10px',
                border: 'none',
                backgroundColor: 'var(--primary)',
                color: 'var(--on-primary, #ffffff)',
                fontSize: '0.76rem',
                fontWeight: 800,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.38rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                boxShadow: '0 2px 10px var(--primary-glow)',
              }}
            >
              <LayoutDashboard size={14} />
              <span>{isCompact ? 'Admin' : 'Dashboard Admin'}</span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
