import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  MessageCircle,
  QrCode,
  Send,
  Share2,
  Smartphone,
  X,
} from 'lucide-react';
import {
  copyCatalogShareUrl,
  downloadInternalQrAsPng,
  getInternalStoreQRUrl,
} from '../custom-domain/catalogShare';
import {
  buildSocialShareBundle,
  type ShareStoreContext,
  type ShareTarget,
} from './shareMessageTemplates';
import {
  downloadStoryCardPng,
  renderShareStoryCard,
  shareStoryCardToSocial,
} from './shareCardCanvas';

export interface UnifiedShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  formFactor: 'desktop' | 'tablet' | 'mobile';
  store: ShareStoreContext;
  target: ShareTarget;
  onToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type PreviewTab = 'story' | 'message' | 'qr';

function XBrandIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function InstagramBrandIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

export const UnifiedShareModal: React.FC<UnifiedShareModalProps> = ({
  isOpen,
  onClose,
  formFactor,
  store,
  target,
  onToast,
}) => {
  const isMobile = formFactor === 'mobile';
  const isTablet = formFactor === 'tablet';
  const [previewTab, setPreviewTab] = useState<PreviewTab>('story');
  const [storyPreviewUrl, setStoryPreviewUrl] = useState<string>('');
  const [storyLoading, setStoryLoading] = useState<boolean>(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [copiedMode, setCopiedMode] = useState<'link' | 'message' | null>(null);

  // Mobile bottom sheet drag-to-close physics (60/120 FPS)
  const [dragY, setDragY] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isClosing, setIsClosing] = useState<boolean>(false);
  const dragStartYRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const bundle = useMemo(
    () => buildSocialShareBundle(store, target),
    [store, target],
  );
  const qrImageUrl = useMemo(
    () => (target.kind === 'store' ? getInternalStoreQRUrl(store.storeSlug) : ''),
    [store.storeSlug, target.kind],
  );
  const supportsNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  // Reset tab & states whenever opened or target changes
  useEffect(() => {
    if (!isOpen) return;
    setPreviewTab('story');
    setDragY(0);
    setIsDragging(false);
    setIsClosing(false);
    setCopiedMode(null);
  }, [isOpen, target.kind, target.kind === 'item' ? target.item?.id : 'store']);

  // Render live 9:16 Story PNG preview whenever opened
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setStoryLoading(true);
    setStoryPreviewUrl('');

    renderShareStoryCard(store, target)
      .then((res) => {
        if (!cancelled) {
          setStoryPreviewUrl(res.dataUrl);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStoryPreviewUrl('');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setStoryLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, store, target]);

  const requestClose = useCallback(() => {
    if (isMobile) {
      if (isClosing) return;
      setIsClosing(true);
      setIsDragging(false);
      setDragY(window.innerHeight || 800);
      closeTimerRef.current = window.setTimeout(() => {
        setIsClosing(false);
        setDragY(0);
        onClose();
      }, 240);
      return;
    }
    onClose();
  }, [isMobile, isClosing, onClose]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  // Escape key dismissal
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        requestClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, requestClose]);

  if (!isOpen) return null;

  const notify = (msg: string, type: 'success' | 'error' | 'info' = 'success') => {
    if (onToast) onToast(msg, type);
  };

  const handleCopyLink = async () => {
    const ok = await copyCatalogShareUrl(bundle.canonicalUrl);
    if (ok) {
      setCopiedMode('link');
      notify(
        target.kind === 'item'
          ? 'Tautan item berhasil disalin'
          : 'Tautan katalog berhasil disalin',
        'success',
      );
      window.setTimeout(() => setCopiedMode((prev) => (prev === 'link' ? null : prev)), 2500);
    } else {
      notify('Gagal menyalin tautan.', 'error');
    }
  };

  const handleCopyMessage = async () => {
    const ok = await copyCatalogShareUrl(bundle.copyMessageText);
    if (ok) {
      setCopiedMode('message');
      notify('Template pesan & tautan disalin — siap ditempel di chat', 'success');
      window.setTimeout(() => setCopiedMode((prev) => (prev === 'message' ? null : prev)), 2500);
    } else {
      notify('Gagal menyalin template pesan.', 'error');
    }
  };

  const handleOpenExternalChannel = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleStoryShare = async () => {
    setBusyAction('story');
    try {
      const res = await shareStoryCardToSocial(store, target);
      if (res.mode === 'native-file') {
        notify(
          res.urlCopied
            ? 'Kartu Story dibagikan. Tautan juga disalin untuk Stiker Link!'
            : 'Kartu Story siap dibagikan.',
          'success',
        );
      } else if (res.mode === 'downloaded') {
        notify(
          res.urlCopied
            ? 'Poster Story 9:16 (PNG HD) diunduh & tautan disalin untuk Stiker Link IG Story!'
            : 'Poster Story 9:16 (PNG HD) berhasil diunduh!',
          'success',
        );
      }
    } catch {
      notify('Gagal menyiapkan kartu Story.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadStoryPng = async () => {
    setBusyAction('download-story');
    try {
      await downloadStoryCardPng(store, target);
      notify('Kartu Story 9:16 (PNG HD) berhasil diunduh', 'success');
    } catch {
      notify('Gagal mengunduh kartu Story.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadQrPoster = async () => {
    if (!qrImageUrl) return;
    setBusyAction('download-qr');
    try {
      const fmt = await downloadInternalQrAsPng(qrImageUrl, store.storeSlug, {
        storeTitle: store.storeTitle,
        storeSlogan: store.storeSlogan,
        storeLogoUrl: store.storeLogoUrl,
        shareUrl: bundle.canonicalUrl,
      });
      notify(
        fmt === 'png'
          ? 'Poster QR Code profesional berhasil diunduh (PNG HD)'
          : 'Gambar QR Code berhasil diunduh (SVG)',
        'success',
      );
    } catch {
      window.open(qrImageUrl, '_blank', 'noopener,noreferrer');
      notify('Membuka QR Code di tab baru...', 'info');
    } finally {
      setBusyAction(null);
    }
  };

  const handleNativeShare = async () => {
    if (!supportsNativeShare) {
      await handleCopyMessage();
      return;
    }
    try {
      await navigator.share(bundle.nativeShareData);
    } catch {
      // User dismissed native share sheet
    }
  };

  // Mobile Touch Drag Handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    if (!isMobile || isClosing) return;
    dragStartYRef.current = e.touches[0].clientY;
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isMobile || dragStartYRef.current === null || isClosing) return;
    const delta = e.touches[0].clientY - dragStartYRef.current;
    if (delta < 0) {
      // Asymptotic rubber-banding upward, capped at -24px
      const damped = Math.max(-24, delta * 0.16);
      setDragY(damped);
    } else {
      setDragY(delta);
    }
  };

  const handleTouchEnd = () => {
    if (!isMobile || dragStartYRef.current === null || isClosing) return;
    dragStartYRef.current = null;
    if (dragY >= 70) {
      requestClose();
    } else {
      setIsDragging(false);
      setDragY(0);
    }
  };

  const modalTitle = target.kind === 'item' ? 'Bagikan Item Katalog' : 'Bagikan Profil Katalog';
  const modalSubtitle =
    target.kind === 'item'
      ? `${bundle.title} · ${bundle.priceLabel}`
      : `${bundle.storeTitle} · ${bundle.displayHost}`;

  const tabItems: Array<{ id: PreviewTab; label: string; icon: React.ReactNode }> = [
    { id: 'story', label: 'Kartu Story', icon: <Smartphone size={14} /> },
    { id: 'message', label: 'Template Pesan', icon: <FileText size={14} /> },
    ...(target.kind === 'store'
      ? [{ id: 'qr' as const, label: 'QR Katalog', icon: <QrCode size={14} /> }]
      : []),
  ];

  const previewStage = (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
        minWidth: 0,
      }}
    >
      {/* Segmented Mode Tabs */}
      <div
        role="tablist"
        aria-label="Mode pratinjau bagikan"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${tabItems.length}, minmax(0, 1fr))`,
          gap: '0.35rem',
          padding: '0.28rem',
          borderRadius: '0.75rem',
          backgroundColor: 'var(--bg-deep)',
          border: '1px solid var(--border-light)',
        }}
      >
        {tabItems.map((tab) => {
          const active = previewTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setPreviewTab(tab.id)}
              style={{
                minHeight: '38px',
                padding: '0.4rem 0.55rem',
                borderRadius: '0.55rem',
                border: active ? '1px solid var(--border-hover)' : '1px solid transparent',
                backgroundColor: active ? 'var(--bg-card)' : 'transparent',
                color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                fontSize: '0.75rem',
                fontWeight: active ? 700 : 600,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.35rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                boxShadow: active ? '0 2px 8px rgba(0, 0, 0, 0.06)' : 'none',
                transition: 'all 0.16s ease',
              }}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Preview Body */}
      {previewTab === 'story' && (
        <div
          data-share-preview="story"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.6rem',
            padding: isMobile ? '0.85rem' : '1rem',
            borderRadius: '1rem',
            backgroundColor: 'var(--bg-deep)',
            border: '1px solid var(--border-light)',
          }}
        >
          <div
            style={{
              width: isMobile ? '176px' : '220px',
              aspectRatio: '9 / 16',
              borderRadius: '1rem',
              overflow: 'hidden',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-light)',
              boxShadow: '0 14px 32px rgba(15, 23, 42, 0.16)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
            }}
          >
            {storyLoading ? (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.5rem',
                  color: 'var(--text-secondary)',
                  fontSize: '0.74rem',
                  padding: '1rem',
                  textAlign: 'center',
                }}
              >
                <Loader2 size={22} className="animate-spin" style={{ color: 'var(--primary)' }} />
                <span>Menyiapkan kartu Story...</span>
              </div>
            ) : storyPreviewUrl ? (
              <img
                src={storyPreviewUrl}
                alt={`Pratinjau Kartu Story ${bundle.title}`}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  display: 'block',
                }}
              />
            ) : (
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', padding: '1rem', textAlign: 'center' }}>
                Pratinjau Story siap saat diunduh
              </span>
            )}
          </div>
          <p
            style={{
              margin: 0,
              fontSize: '0.72rem',
              color: 'var(--text-secondary)',
              textAlign: 'center',
              lineHeight: 1.45,
              maxWidth: '280px',
            }}
          >
            Format 9:16 HD (1080x1920) otomatis selaras tema etalase — siap untuk Instagram Story &amp; Status WhatsApp.
          </p>
        </div>
      )}

      {previewTab === 'message' && (
        <div
          data-share-preview="message"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.6rem',
            padding: '1rem',
            borderRadius: '1rem',
            backgroundColor: 'var(--bg-deep)',
            border: '1px solid var(--border-light)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
            }}
          >
            <span
              style={{
                fontSize: '0.7rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: 'var(--primary)',
              }}
            >
              Pratinjau Template WhatsApp / Chat
            </span>
            <button
              type="button"
              onClick={handleCopyMessage}
              style={{
                padding: '0.28rem 0.65rem',
                borderRadius: '0.45rem',
                border: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-card)',
                color: 'var(--text-primary)',
                fontSize: '0.72rem',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                cursor: 'pointer',
              }}
            >
              {copiedMode === 'message' ? <Check size={13} /> : <Copy size={13} />}
              <span>{copiedMode === 'message' ? 'Disalin' : 'Salin'}</span>
            </button>
          </div>
          <pre
            style={{
              margin: 0,
              padding: '0.9rem',
              borderRadius: '0.75rem',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-light)',
              color: 'var(--text-primary)',
              fontSize: '0.77rem',
              lineHeight: 1.55,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              fontFamily: 'inherit',
              maxHeight: isMobile ? '220px' : '320px',
              overflowY: 'auto',
            }}
          >
            {bundle.whatsappText}
          </pre>
        </div>
      )}

      {previewTab === 'qr' && target.kind === 'store' && (
        <div
          data-share-preview="qr"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.75rem',
            padding: '1.15rem',
            borderRadius: '1rem',
            backgroundColor: 'var(--bg-deep)',
            border: '1px solid var(--border-light)',
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              padding: '0.9rem',
              borderRadius: '1rem',
              border: '1px solid var(--border-light)',
              boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
            }}
          >
            {qrImageUrl ? (
              <img
                src={qrImageUrl}
                alt={`QR Code ${bundle.storeTitle}`}
                style={{ width: '176px', height: '176px', display: 'block' }}
              />
            ) : (
              <div style={{ width: '176px', height: '176px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#475569', fontSize: '0.76rem', textAlign: 'center' }}>
                QR belum tersedia
              </div>
            )}
          </div>
          <button
            type="button"
            disabled={busyAction === 'download-qr' || !qrImageUrl}
            onClick={handleDownloadQrPoster}
            style={{
              minHeight: '44px',
              padding: '0.6rem 1.1rem',
              borderRadius: '0.7rem',
              border: '1px solid var(--border-light)',
              backgroundColor: 'var(--bg-card)',
              color: 'var(--text-primary)',
              fontSize: '0.8rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              cursor: busyAction === 'download-qr' ? 'wait' : 'pointer',
            }}
          >
            <Download size={15} />
            <span>{busyAction === 'download-qr' ? 'Menyiapkan Poster QR...' : 'Unduh Poster QR (HD)'}</span>
          </button>
        </div>
      )}
    </div>
  );

  const actionsPanel = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', minWidth: 0 }}>
      {/* Primary Highlight Actions: WhatsApp + IG Story */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
        <div
          style={{
            fontSize: '0.72rem',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            color: 'var(--text-secondary)',
          }}
        >
          Bagikan Langsung dengan Template
        </div>

        <button
          type="button"
          data-share-action="whatsapp"
          onClick={() => handleOpenExternalChannel(bundle.whatsappUrl)}
          style={{
            width: '100%',
            minHeight: '48px',
            padding: '0.7rem 1rem',
            borderRadius: '0.8rem',
            border: 'none',
            backgroundColor: 'var(--primary)',
            color: 'var(--on-primary, #ffffff)',
            fontSize: '0.86rem',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.65rem',
            cursor: 'pointer',
            boxShadow: '0 6px 18px var(--primary-glow)',
            transition: 'transform 0.16s ease, opacity 0.16s ease',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem' }}>
            <MessageCircle size={18} />
            <span>Bagikan via WhatsApp</span>
          </span>
          <ExternalLink size={15} style={{ opacity: 0.85 }} />
        </button>

        <button
          type="button"
          data-share-action="story"
          disabled={busyAction === 'story'}
          onClick={handleStoryShare}
          style={{
            width: '100%',
            minHeight: '48px',
            padding: '0.7rem 1rem',
            borderRadius: '0.8rem',
            border: '1px solid var(--border-hover)',
            backgroundColor: 'var(--bg-deep)',
            color: 'var(--text-primary)',
            fontSize: '0.85rem',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.65rem',
            cursor: busyAction === 'story' ? 'wait' : 'pointer',
            transition: 'all 0.16s ease',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem' }}>
            {busyAction === 'story' ? <Loader2 size={18} className="animate-spin" /> : <span style={{ color: 'var(--primary)', display: 'inline-flex' }}><InstagramBrandIcon size={18} /></span>}
            <span>{busyAction === 'story' ? 'Membuat Kartu Story...' : 'Bagikan ke IG Story / Status WA'}</span>
          </span>
          <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--primary)' }}>9:16 PNG</span>
        </button>
      </div>

      {/* Secondary Social Channels Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: '0.55rem',
        }}
      >
        <button
          type="button"
          data-share-action="telegram"
          onClick={() => handleOpenExternalChannel(bundle.telegramUrl)}
          style={{
            minHeight: '44px',
            padding: '0.6rem 0.8rem',
            borderRadius: '0.75rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-deep)',
            color: 'var(--text-primary)',
            fontSize: '0.8rem',
            fontWeight: 600,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.45rem',
            cursor: 'pointer',
          }}
        >
          <Send size={15} style={{ color: 'var(--primary)' }} />
          <span>Telegram</span>
        </button>

        <button
          type="button"
          data-share-action="x"
          onClick={() => handleOpenExternalChannel(bundle.xUrl)}
          style={{
            minHeight: '44px',
            padding: '0.6rem 0.8rem',
            borderRadius: '0.75rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-deep)',
            color: 'var(--text-primary)',
            fontSize: '0.8rem',
            fontWeight: 600,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.45rem',
            cursor: 'pointer',
          }}
        >
          <XBrandIcon size={14} />
          <span>Bagikan ke X</span>
        </button>

        <button
          type="button"
          data-share-action="copy-message"
          onClick={handleCopyMessage}
          style={{
            minHeight: '44px',
            padding: '0.6rem 0.8rem',
            borderRadius: '0.75rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-deep)',
            color: 'var(--text-primary)',
            fontSize: '0.8rem',
            fontWeight: 600,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.45rem',
            cursor: 'pointer',
          }}
        >
          {copiedMode === 'message' ? <Check size={15} style={{ color: 'var(--primary)' }} /> : <FileText size={15} style={{ color: 'var(--primary)' }} />}
          <span>{copiedMode === 'message' ? 'Pesan Disalin' : 'Salin Pesan'}</span>
        </button>

        <button
          type="button"
          data-share-action="download-story"
          disabled={busyAction === 'download-story'}
          onClick={handleDownloadStoryPng}
          style={{
            minHeight: '44px',
            padding: '0.6rem 0.8rem',
            borderRadius: '0.75rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-deep)',
            color: 'var(--text-primary)',
            fontSize: '0.8rem',
            fontWeight: 600,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.45rem',
            cursor: busyAction === 'download-story' ? 'wait' : 'pointer',
          }}
        >
          <Download size={15} style={{ color: 'var(--primary)' }} />
          <span>{busyAction === 'download-story' ? 'Mengunduh...' : 'Unduh Kartu'}</span>
        </button>
      </div>

      {/* Native OS Share when available */}
      {supportsNativeShare && (
        <button
          type="button"
          data-share-action="native"
          onClick={handleNativeShare}
          style={{
            width: '100%',
            minHeight: '44px',
            padding: '0.6rem 0.9rem',
            borderRadius: '0.75rem',
            border: '1px dashed var(--border-hover)',
            backgroundColor: 'transparent',
            color: 'var(--text-primary)',
            fontSize: '0.8rem',
            fontWeight: 600,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.45rem',
            cursor: 'pointer',
          }}
        >
          <Share2 size={15} style={{ color: 'var(--primary)' }} />
          <span>Bagikan ke Aplikasi Lainnya</span>
        </button>
      )}

      {/* Canonical URL Copy Strip */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.45rem 0.5rem 0.45rem 0.8rem',
          borderRadius: '0.75rem',
          backgroundColor: 'var(--bg-deep)',
          border: '1px solid var(--border-light)',
        }}
      >
        <Link2 size={14} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
        <span
          title={bundle.canonicalUrl}
          style={{
            flex: 1,
            minWidth: 0,
            fontSize: '0.75rem',
            color: 'var(--text-secondary)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            fontFamily: 'monospace',
          }}
        >
          {bundle.canonicalUrl}
        </span>
        <button
          type="button"
          data-share-action="copy-link"
          onClick={handleCopyLink}
          style={{
            minHeight: '36px',
            padding: '0.35rem 0.75rem',
            borderRadius: '0.55rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)',
            color: copiedMode === 'link' ? 'var(--primary)' : 'var(--text-primary)',
            fontSize: '0.75rem',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.3rem',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          {copiedMode === 'link' ? <Check size={13} /> : <Copy size={13} />}
          <span>{copiedMode === 'link' ? 'Disalin' : 'Salin Link'}</span>
        </button>
      </div>
    </div>
  );

  // ===========================================================================
  // MOBILE NATIVE: SLIDE-UP BOTTOM SHEET (NO CLOSE 'X' IN HEADER)
  // ===========================================================================
  if (isMobile) {
    return (
      <div
        data-unified-share-modal="mobile"
        data-share-kind={target.kind}
        role="dialog"
        aria-modal="true"
        aria-labelledby="unified-share-title-mobile"
        onClick={requestClose}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 100020,
          backgroundColor: 'rgba(15, 23, 42, 0.56)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          opacity: isClosing ? 0 : 1,
          transition: 'opacity 0.24s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'relative',
            width: '100%',
            maxHeight: '90dvh',
            backgroundColor: 'var(--bg-card)',
            borderTop: '1px solid var(--border-light)',
            borderTopLeftRadius: '1.5rem',
            borderTopRightRadius: '1.5rem',
            boxShadow: '0 -16px 48px rgba(0, 0, 0, 0.38)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            transform: `translateY(${dragY}px)`,
            transition: isDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          {/* Solid bottom apron to prevent gap during upward rubber-banding */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: '-48px',
              height: '48px',
              backgroundColor: 'var(--bg-card)',
              pointerEvents: 'none',
            }}
          />

          {/* Drag Handle + Clean Mobile Header (NO X button) */}
          <div
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            style={{
              touchAction: 'none',
              userSelect: 'none',
              padding: '0.6rem 1.25rem 0.9rem',
              borderBottom: '1px solid var(--border-light)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
              flexShrink: 0,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <div
                style={{
                  width: '40px',
                  height: '4px',
                  borderRadius: '9999px',
                  backgroundColor: 'var(--border-hover, rgba(148, 163, 184, 0.45))',
                }}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '0.75rem',
                  backgroundColor: 'var(--primary-glow)',
                  color: 'var(--primary)',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Share2 size={18} />
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <h3
                  id="unified-share-title-mobile"
                  style={{
                    margin: 0,
                    fontSize: '1rem',
                    fontWeight: 800,
                    color: 'var(--text-primary)',
                    lineHeight: 1.25,
                  }}
                >
                  {modalTitle}
                </h3>
                <p
                  style={{
                    margin: '0.15rem 0 0 0',
                    fontSize: '0.75rem',
                    color: 'var(--text-secondary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {modalSubtitle}
                </p>
              </div>
            </div>
          </div>

          {/* Scrollable Sheet Body */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              WebkitOverflowScrolling: 'touch',
              overscrollBehavior: 'contain',
              padding: '1rem 1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.1rem',
            }}
          >
            {previewStage}
            {actionsPanel}
          </div>

          {/* Mobile Sticky Footer with Minimum Safe-Area Padding Floor */}
          <div
            style={{
              padding: '0.85rem 1.25rem calc(20px + env(safe-area-inset-bottom, 0px))',
              borderTop: '1px solid var(--border-light)',
              backgroundColor: 'var(--bg-card)',
              flexShrink: 0,
            }}
          >
            <button
              type="button"
              onClick={requestClose}
              style={{
                width: '100%',
                minHeight: '44px',
                borderRadius: '0.75rem',
                border: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-deep)',
                color: 'var(--text-primary)',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===========================================================================
  // DESKTOP & TABLET: CENTERED FLOATING DIALOG
  // ===========================================================================
  return (
    <div
      data-unified-share-modal={formFactor}
      data-share-kind={target.kind}
      role="dialog"
      aria-modal="true"
      aria-labelledby="unified-share-title-desktop"
      onClick={requestClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100020,
        backgroundColor: 'rgba(15, 23, 42, 0.62)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: isTablet ? '1.25rem' : '1.5rem',
        animation: 'fadeIn 0.2s ease-out',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: isTablet ? '740px' : '820px',
          maxHeight: '90vh',
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-light)',
          borderRadius: '1.25rem',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.35)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '1.15rem 1.5rem',
            borderBottom: '1px solid var(--border-light)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', minWidth: 0 }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '0.75rem',
                backgroundColor: 'var(--primary-glow)',
                color: 'var(--primary)',
                border: '1px solid var(--border-light)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Share2 size={19} />
            </div>
            <div style={{ minWidth: 0 }}>
              <h3
                id="unified-share-title-desktop"
                style={{
                  margin: 0,
                  fontSize: '1.08rem',
                  fontWeight: 800,
                  color: 'var(--text-primary)',
                }}
              >
                {modalTitle}
              </h3>
              <p
                style={{
                  margin: '0.15rem 0 0 0',
                  fontSize: '0.78rem',
                  color: 'var(--text-secondary)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {modalSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Tutup dialog bagikan"
            onClick={requestClose}
            style={{
              width: isTablet ? '44px' : '36px',
              height: isTablet ? '44px' : '36px',
              borderRadius: '50%',
              border: '1px solid var(--border-light)',
              backgroundColor: 'var(--bg-deep)',
              color: 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* 2-Column Adaptive Content */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            padding: '1.35rem 1.5rem 1.5rem',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
            gap: '1.35rem',
            alignItems: 'start',
          }}
        >
          {previewStage}
          {actionsPanel}
        </div>
      </div>
    </div>
  );
};
