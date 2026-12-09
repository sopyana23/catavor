import React from 'react';
import { ImageOff, Loader2 } from 'lucide-react';
import { useAuthenticatedMediaUrl } from './useAuthenticatedMediaUrl';

export interface AuthenticatedProofImageProps {
  src?: string | null;
  alt?: string;
  apiToken?: string | null;
  storeSlug?: string | null;
  className?: string;
  style?: React.CSSProperties;
  onClick?: (resolvedSrc: string) => void;
  fallbackText?: string;
}

export const AuthenticatedProofImage: React.FC<AuthenticatedProofImageProps> = ({
  src,
  alt = 'Bukti pembayaran',
  apiToken,
  storeSlug,
  className,
  style,
  onClick,
  fallbackText = 'Bukti pembayaran tidak dapat dimuat',
}) => {
  const { resolvedUrl, loading, error } = useAuthenticatedMediaUrl(src, apiToken, storeSlug);

  if (!src) return null;

  if (loading) {
    return (
      <div
        className={className}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.45rem',
          minHeight: '96px',
          background: 'var(--bg-secondary, rgba(148,163,184,0.1))',
          color: 'var(--text-muted, #64748b)',
          borderRadius: '8px',
          fontSize: '0.78rem',
          ...style,
        }}
      >
        <Loader2 size={16} className="spin" />
        <span>Memuat bukti...</span>
      </div>
    );
  }

  if (error || !resolvedUrl) {
    return (
      <div
        className={className}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.35rem',
          minHeight: '96px',
          padding: '0.75rem',
          background: 'var(--bg-secondary, rgba(148,163,184,0.1))',
          color: 'var(--text-muted, #64748b)',
          borderRadius: '8px',
          fontSize: '0.76rem',
          textAlign: 'center',
          ...style,
        }}
      >
        <ImageOff size={18} />
        <span>{fallbackText}</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedUrl}
      alt={alt}
      className={className}
      style={{
        cursor: onClick ? 'zoom-in' : style?.cursor,
        ...style,
      }}
      onClick={onClick ? () => onClick(resolvedUrl) : undefined}
    />
  );
};
