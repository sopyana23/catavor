import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Link2,
  Loader2,
  QrCode,
  Share2,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import {
  copyCatalogShareUrl,
  downloadInternalQrAsPng,
  getInternalStoreQRUrl,
  probeVerifiedQrTarget,
  type VerifiedQrDomainInfo,
} from '../custom-domain/catalogShare';
import {
  buildNativeSharePayload,
  buildSocialShareBundle,
  resolveItemCategoryLabel,
  resolvePrimaryItemImage,
  type ShareStoreContext,
  type ShareTarget,
} from './shareMessageTemplates';
import {
  downloadStoryCardPng,
  renderShareStoryCard,
  shareStoryCardToSocial,
} from './shareCardCanvas';
import {
  buildShareablePublicStoreUrl,
  describeActiveCatalogFilters,
  hasActiveCatalogFilters,
  parseCatalogFilterFromSearch,
  type CatalogFilterUrlState,
} from '../storefront/catalogFilterUrl';

export interface UnifiedShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  formFactor: 'desktop' | 'tablet' | 'mobile';
  store: ShareStoreContext;
  target: ShareTarget;
  onToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  /**
   * When true, renders the streamlined share content inline without modal chrome
   * or full-page header (used by embedded subpages like QRCodeMobileSubPage).
   */
  embedded?: boolean;
}

type PreviewTab = 'qr' | 'story';

// Module-level cache prevents rapid re-renders/flicker when parent components
// pass fresh object literals or when toggling between QR Katalog & Kartu Story.
const storyPreviewCache = new Map<string, string>();
const MAX_STORY_CACHE_ENTRIES = 16;

function setCachedStoryPreview(key: string, dataUrl: string): void {
  if (storyPreviewCache.has(key)) {
    storyPreviewCache.delete(key);
  }
  storyPreviewCache.set(key, dataUrl);
  if (storyPreviewCache.size > MAX_STORY_CACHE_ENTRIES) {
    const oldestKey = storyPreviewCache.keys().next().value;
    if (oldestKey) storyPreviewCache.delete(oldestKey);
  }
}

export const UnifiedShareModal: React.FC<UnifiedShareModalProps> = ({
  isOpen,
  onClose,
  formFactor,
  store,
  target,
  onToast,
  embedded = false,
}) => {
  const isMobile = formFactor === 'mobile';
  const isTablet = formFactor === 'tablet';
  const isStoreMode = target.kind === 'store';

  const detectInitialShareContext = (): {
    scope: 'catalog' | 'filtered' | 'about';
    filters: CatalogFilterUrlState | null;
  } => {
    if (!isStoreMode || typeof window === 'undefined') {
      return { scope: 'catalog', filters: null };
    }
    const cleanPath = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    const params = new URLSearchParams(window.location.search);
    const onAboutPage = cleanPath.endsWith('/about') || params.get('tab') === 'about';
    const parsedFilters = parseCatalogFilterFromSearch(window.location.search);
    const activeFiltersPresent = hasActiveCatalogFilters(parsedFilters);
    return {
      scope: onAboutPage ? 'about' : activeFiltersPresent ? 'filtered' : 'catalog',
      filters: activeFiltersPresent ? parsedFilters : null,
    };
  };

  // Default tab: QR Katalog first for Store Profile, Kartu Story directly for Item
  const [previewTab, setPreviewTab] = useState<PreviewTab>(isStoreMode ? 'qr' : 'story');
  const [shareScope, setShareScope] = useState<'catalog' | 'filtered' | 'about'>(
    () => detectInitialShareContext().scope,
  );
  const [detectedPageFilters, setDetectedPageFilters] = useState<CatalogFilterUrlState | null>(
    () => detectInitialShareContext().filters,
  );
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [verifiedDomainInfo, setVerifiedDomainInfo] = useState<VerifiedQrDomainInfo | null>(null);
  const [sheetDragY, setSheetDragY] = useState<number>(0);
  const [isSheetDragging, setIsSheetDragging] = useState<boolean>(false);
  const [isSheetClosing, setIsSheetClosing] = useState<boolean>(false);
  const dragStartYRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  // Build deterministic primitive fingerprint so parent re-renders NEVER trigger flicker
  const themeConfigKey = useMemo(() => {
    if (!store.themeConfig) return '';
    if (typeof store.themeConfig === 'string') return store.themeConfig;
    try {
      return JSON.stringify(store.themeConfig);
    } catch {
      return '';
    }
  }, [store.themeConfig]);

  const itemId = target.kind === 'item' ? String(target.item?.id ?? '') : '';
  const itemName = target.kind === 'item' ? String(target.item?.name ?? '') : '';
  const itemPrice = target.kind === 'item' ? String(target.item?.price ?? '') : '';
  const itemDesc = target.kind === 'item' ? String(target.item?.description ?? '') : '';
  const itemCat = target.kind === 'item' ? resolveItemCategoryLabel(target.item) : '';
  const itemImg = target.kind === 'item' ? resolvePrimaryItemImage(target.item) : '';

  const verifiedUrlKey = verifiedDomainInfo?.targetUrl || '';
  const verifiedModeKey = verifiedDomainInfo?.mode || '';

  const renderKey = useMemo(
    () =>
      [
        target.kind,
        store.storeSlug || '',
        store.storeTitle || '',
        store.storeSlogan || '',
        store.aboutDescription || '',
        store.storeLogoUrl || '',
        store.storeCoverUrl || '',
        store.storeCoverPosition || '',
        store.storeTheme || '',
        themeConfigKey,
        store.plan || '',
        store.customDomain || '',
        store.customDomainStatus || '',
        verifiedUrlKey,
        verifiedModeKey,
        itemId,
        itemName,
        itemPrice,
        itemDesc,
        itemCat,
        itemImg,
      ].join('||'),
    [
      target.kind,
      store.storeSlug,
      store.storeTitle,
      store.storeSlogan,
      store.aboutDescription,
      store.storeLogoUrl,
      store.storeCoverUrl,
      store.storeCoverPosition,
      store.storeTheme,
      themeConfigKey,
      store.plan,
      store.customDomain,
      store.customDomainStatus,
      verifiedUrlKey,
      verifiedModeKey,
      itemId,
      itemName,
      itemPrice,
      itemDesc,
      itemCat,
      itemImg,
    ],
  );

  // Reconcile store context with live server verification (if custom domain fell back to platform URL)
  const effectiveStore = useMemo<ShareStoreContext>(() => {
    if (!verifiedDomainInfo) return store;
    const isFallback =
      verifiedDomainInfo.mode === 'platform_fallback' ||
      verifiedDomainInfo.mode === 'platform_default';
    return {
      ...store,
      ...(verifiedDomainInfo.targetUrl
        ? { verifiedCanonicalUrl: verifiedDomainInfo.targetUrl }
        : {}),
      ...(isFallback ? { customDomain: null, customDomainStatus: 'none' } : {}),
    };
  }, [store, verifiedDomainInfo]);

  // Latest store/target refs so canvas renderer effect depends ONLY on primitive renderKey
  const storeRef = useRef<ShareStoreContext>(effectiveStore);
  const targetRef = useRef<ShareTarget>(target);
  useLayoutEffect(() => {
    storeRef.current = effectiveStore;
    targetRef.current = target;
  });

  const [renderedStory, setRenderedStory] = useState<{
    key: string;
    url: string;
    failed: boolean;
  } | null>(null);
  const activeKeyRef = useRef<string>('');
  const mobileScrollRef = useRef<HTMLDivElement | null>(null);

  const cachedStoryUrl = storyPreviewCache.get(renderKey) || '';
  const storyPreviewUrl =
    cachedStoryUrl || (renderedStory?.key === renderKey ? renderedStory.url : '');
  const storyLoading =
    !storyPreviewUrl && !(renderedStory?.key === renderKey && renderedStory.failed);

  // Share bundle derived directly from current store & target (no ref access during render)
  const bundle = useMemo(
    () => buildSocialShareBundle(effectiveStore, target),
    [effectiveStore, target],
  );

  const qrImageUrl = useMemo(
    () =>
      isStoreMode
        ? getInternalStoreQRUrl(store.storeSlug, {
            verifyDomain: verifiedDomainInfo?.mode === 'platform_fallback',
          })
        : '',
    [store.storeSlug, isStoreMode, verifiedDomainInfo?.mode],
  );

  // Reset default tab only when opening or switching between store <-> item (or different item)
  const targetIdentity = target.kind === 'item' ? `item:${itemId}` : 'store';
  const [prevModalTargetKey, setPrevModalTargetKey] = useState({
    isOpen,
    targetIdentity,
    kind: target.kind,
    storeSlug: store.storeSlug,
  });
  if (
    prevModalTargetKey.isOpen !== isOpen ||
    prevModalTargetKey.targetIdentity !== targetIdentity ||
    prevModalTargetKey.kind !== target.kind ||
    prevModalTargetKey.storeSlug !== store.storeSlug
  ) {
    setPrevModalTargetKey({
      isOpen,
      targetIdentity,
      kind: target.kind,
      storeSlug: store.storeSlug,
    });
    if (isOpen) {
      setPreviewTab(target.kind === 'store' ? 'qr' : 'story');
      setCopiedLink(false);
      setVerifiedDomainInfo(null);
      setSheetDragY(0);
      setIsSheetDragging(false);
      setIsSheetClosing(false);
      if (target.kind === 'store' && typeof window !== 'undefined') {
        const cleanPath = window.location.pathname.replace(/\/+$/, '').toLowerCase();
        const params = new URLSearchParams(window.location.search);
        const onAboutPage = cleanPath.endsWith('/about') || params.get('tab') === 'about';
        const parsedFilters = parseCatalogFilterFromSearch(window.location.search);
        const activeFiltersPresent = hasActiveCatalogFilters(parsedFilters);
        setDetectedPageFilters(activeFiltersPresent ? parsedFilters : null);
        setShareScope(onAboutPage ? 'about' : activeFiltersPresent ? 'filtered' : 'catalog');
      } else {
        setDetectedPageFilters(null);
        setShareScope('catalog');
      }
    }
  }

  // Reset mobile full-page scroll to top on open so user starts cleanly at the header
  useEffect(() => {
    if (!isOpen || !isMobile || embedded || typeof window === 'undefined') return;
    if (mobileScrollRef.current) {
      mobileScrollRef.current.scrollTop = 0;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [isOpen, isMobile, embedded, targetIdentity]);

  // When a store claims an active custom domain, probe live backend verification once on open
  const hasClaimedCustomDomain = Boolean(
    String(store.customDomain || '').trim() &&
      String(store.customDomainStatus || '').trim().toLowerCase() === 'active',
  );
  useEffect(() => {
    if (!isOpen || !hasClaimedCustomDomain || !store.storeSlug) return;
    let cancelled = false;
    probeVerifiedQrTarget(store.storeSlug, target.kind === 'item' ? itemId : undefined).then((info) => {
      if (!cancelled && info) {
        setVerifiedDomainInfo(info);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, hasClaimedCustomDomain, store.storeSlug, target.kind, itemId]);

  // Flicker-free Story 9:16 renderer: runs strictly once per unique renderKey
  useEffect(() => {
    if (!isOpen) return;

    if (storyPreviewCache.has(renderKey)) {
      activeKeyRef.current = renderKey;
      return;
    }

    // Avoid duplicate in-flight render for the exact same key
    if (activeKeyRef.current === renderKey) return;
    activeKeyRef.current = renderKey;

    let cancelled = false;

    renderShareStoryCard(storeRef.current, targetRef.current)
      .then((res) => {
        setCachedStoryPreview(renderKey, res.dataUrl);
        if (!cancelled) {
          setRenderedStory({ key: renderKey, url: res.dataUrl, failed: false });
        }
      })
      .catch(() => {
        if (!cancelled) {
          if (activeKeyRef.current === renderKey) {
            activeKeyRef.current = '';
          }
          setRenderedStory({ key: renderKey, url: '', failed: true });
        }
      });

    return () => {
      cancelled = true;
      if (activeKeyRef.current === renderKey && !storyPreviewCache.has(renderKey)) {
        activeKeyRef.current = '';
      }
    };
  }, [isOpen, renderKey]);

  const requestClose = useCallback(() => {
    onClose();
  }, [onClose]);

  const closeMobileSheet = useCallback(() => {
    if (isSheetClosing) return;
    setIsSheetDragging(false);
    setIsSheetClosing(true);
    if (closeTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(closeTimerRef.current);
    }
    if (typeof window !== 'undefined') {
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        setIsSheetClosing(false);
        setSheetDragY(0);
        onClose();
      }, 260);
    } else {
      onClose();
    }
  }, [isSheetClosing, onClose]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  // Escape key dismissal for desktop, tablet, and mobile sheet
  useEffect(() => {
    if (!isOpen || embedded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (isMobile) {
          closeMobileSheet();
        } else {
          requestClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isMobile, embedded, requestClose, closeMobileSheet]);

  const effectiveShareUrl = useMemo(() => {
    if (!isStoreMode) return bundle.canonicalUrl;
    return buildShareablePublicStoreUrl(bundle.canonicalUrl, {
      mode: shareScope,
      filters: detectedPageFilters || undefined,
    });
  }, [isStoreMode, bundle.canonicalUrl, shareScope, detectedPageFilters]);

  const filterSummaryText = useMemo(
    () => (detectedPageFilters ? describeActiveCatalogFilters(detectedPageFilters) : ''),
    [detectedPageFilters],
  );

  const effectiveCopyMessageText = useMemo(() => {
    if (!isStoreMode || shareScope === 'catalog') return bundle.copyMessageText;
    if (shareScope === 'about') {
      return [
        `Tentang ${bundle.storeTitle}`,
        'Kenali profil bisnis, jam operasional, lokasi, dan informasi resmi kami.',
        '',
        `Lihat informasi lengkap: ${effectiveShareUrl}`,
      ].join('\n');
    }
    const cleanFilter = filterSummaryText.trim();
    return [
      `Pilihan Terkurasi — ${bundle.storeTitle}`,
      ...(cleanFilter ? [`Filter aktif: ${cleanFilter}`] : []),
      '',
      `Lihat hasil pilihan: ${effectiveShareUrl}`,
    ].join('\n');
  }, [isStoreMode, shareScope, bundle.copyMessageText, bundle.storeTitle, effectiveShareUrl, filterSummaryText]);

  if (!isOpen) return null;

  const notify = (msg: string, type: 'success' | 'error' | 'info' = 'success') => {
    if (onToast) onToast(msg, type);
  };

  const handleCopyLink = async () => {
    const ok = await copyCatalogShareUrl(effectiveShareUrl);
    if (ok) {
      setCopiedLink(true);
      notify(
        target.kind === 'item'
          ? 'Tautan item berhasil disalin'
          : shareScope === 'about'
            ? 'Tautan halaman Tentang Kami berhasil disalin'
            : shareScope === 'filtered'
              ? 'Tautan hasil filter katalog berhasil disalin'
              : 'Tautan katalog berhasil disalin',
        'success',
      );
      window.setTimeout(() => setCopiedLink(false), 2500);
    } else {
      notify('Gagal menyalin tautan.', 'error');
    }
  };

  const handleStoryShare = async () => {
    setBusyAction('story');
    try {
      const res = await shareStoryCardToSocial(storeRef.current, targetRef.current);
      if (res.domainMode) {
        setVerifiedDomainInfo({
          targetUrl: res.verifiedTargetUrl,
          mode: res.domainMode,
          reason: res.domainReason,
        });
      }
      if (res.mode === 'native-file') {
        notify(
          res.domainMode === 'platform_fallback'
            ? 'Custom domain belum terhubung — kartu Story memakai tautan cadangan Catavor.'
            : res.urlCopied
              ? 'Kartu Story siap dibagikan. Tautan juga disalin untuk Stiker Link!'
              : 'Kartu Story siap dibagikan.',
          res.domainMode === 'platform_fallback' ? 'info' : 'success',
        );
      } else if (res.mode === 'downloaded') {
        notify(
          res.domainMode === 'platform_fallback'
            ? 'Custom domain belum terhubung — kartu Story 9:16 diunduh dengan tautan cadangan Catavor.'
            : res.urlCopied
              ? 'Kartu Story 9:16 (PNG HD) diunduh & tautan disalin untuk Stiker Link!'
              : 'Kartu Story 9:16 (PNG HD) berhasil diunduh!',
          res.domainMode === 'platform_fallback' ? 'info' : 'success',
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
      const res = await downloadStoryCardPng(storeRef.current, targetRef.current);
      if (res.domainMode) {
        setVerifiedDomainInfo({
          targetUrl: res.verifiedTargetUrl,
          mode: res.domainMode,
          reason: res.domainReason,
        });
      }
      if (res.domainMode === 'platform_fallback') {
        notify(
          'Custom domain belum aktif/terhubung — kartu Story otomatis memakai tautan cadangan Catavor.',
          'info',
        );
      } else {
        notify('Kartu Story 9:16 (PNG HD) berhasil diunduh', 'success');
      }
    } catch {
      notify('Gagal mengunduh kartu Story.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadQrPoster = async () => {
    if (!qrImageUrl) return;
    setBusyAction('download-qr');
    let resolvedInfo: VerifiedQrDomainInfo | null = null;
    try {
      const fmt = await downloadInternalQrAsPng(qrImageUrl, store.storeSlug, {
        storeTitle: store.storeTitle,
        storeSlogan: store.storeSlogan,
        storeLogoUrl: store.storeLogoUrl,
        shareUrl: bundle.canonicalUrl,
        storeTheme: store.storeTheme,
        themeConfig: store.themeConfig,
        plan: store.plan,
        customDomain: store.customDomain,
        customDomainStatus: store.customDomainStatus,
        onDomainResolved: (info) => {
          resolvedInfo = info;
          setVerifiedDomainInfo(info);
        },
      });
      if ((resolvedInfo as VerifiedQrDomainInfo | null)?.mode === 'platform_fallback') {
        notify(
          'Custom domain belum aktif/terhubung — poster QR otomatis memakai tautan cadangan Catavor agar tetap dapat dipindai.',
          'info',
        );
      } else {
        notify(
          fmt === 'png'
            ? 'Poster QR Code profesional berhasil diunduh (PNG HD)'
            : 'Gambar QR Code berhasil diunduh (SVG)',
          'success',
        );
      }
    } catch {
      window.open(qrImageUrl, '_blank', 'noopener,noreferrer');
      notify('Membuka QR Code di tab baru...', 'info');
    } finally {
      setBusyAction(null);
    }
  };

  const handleShareOtherApps = async () => {
    const supportsNative =
      typeof navigator !== 'undefined' && typeof navigator.share === 'function';
    if (supportsNative) {
      try {
        const nativePayload = buildNativeSharePayload({
          bundle,
          shareScope: isStoreMode ? shareScope : 'catalog',
          shareUrl: effectiveShareUrl,
          filterSummaryText,
        });
        await navigator.share(nativePayload);
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        // Fall through to clipboard copy below
      }
    }
    const ok = await copyCatalogShareUrl(effectiveCopyMessageText);
    if (ok) {
      notify('Template pesan & tautan disalin — siap ditempel di WhatsApp atau aplikasi lain', 'success');
    } else {
      notify('Gagal membagikan tautan.', 'error');
    }
  };

  const modalTitle = isStoreMode ? 'Bagikan Profil Katalog' : 'Bagikan Item Katalog';
  const modalSubtitle = isStoreMode
    ? `${bundle.storeTitle} · ${bundle.displayHost}`
    : `${bundle.title} · ${bundle.priceLabel}`;

  // ===========================================================================
  // LEFT / TOP PREVIEW STAGE (QR Katalog first -> Kartu Story; Unduh inside each!)
  // ===========================================================================
  const previewStage = (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
        minWidth: 0,
      }}
    >
      {/* Only 2 tabs (QR Katalog first, Kartu Story second) for Store Profile */}
      {isStoreMode && (
        <div
          role="tablist"
          aria-label="Mode tampilan bagikan"
          className="catavor-share-tablist"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '0.35rem',
            padding: '0.28rem',
            borderRadius: '0.75rem',
            backgroundColor: 'var(--bg-deep)',
            border: '1px solid var(--border-light)',
          }}
        >
          {(
            [
              { id: 'qr' as const, label: 'QR Katalog', icon: <QrCode size={15} /> },
              { id: 'story' as const, label: 'Kartu Story', icon: <Smartphone size={15} /> },
            ]
          ).map((tab) => {
            const active = previewTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                className="catavor-share-tab"
                onClick={() => setPreviewTab(tab.id)}
                style={{
                  minHeight: (isMobile || isTablet) ? '44px' : '38px',
                  padding: '0.45rem 0.65rem',
                  borderRadius: '0.55rem',
                  border: active ? '1px solid var(--border-hover)' : '1px solid transparent',
                  backgroundColor: active ? 'var(--bg-card)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                  fontSize: '0.8rem',
                  fontWeight: active ? 700 : 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem',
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
      )}

      {/* TAB 1 (DEFAULT FOR STORE): QR KATALOG + UNDUH POSTER QR INSIDE */}
      {isStoreMode && previewTab === 'qr' && (
        <div
          data-share-preview="qr"
          className="catavor-share-stage"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.9rem',
            padding: isMobile ? '1.15rem 1rem' : '1.35rem 1.25rem 1.25rem',
            borderRadius: '1rem',
            backgroundColor: 'var(--bg-deep)',
            border: '1px solid var(--border-light)',
          }}
        >
          <div
            className="catavor-share-qr-frame"
            style={{
              backgroundColor: '#ffffff',
              padding: isMobile ? '0.95rem' : '1.15rem',
              borderRadius: '1.1rem',
              border: '1px solid var(--border-light)',
              boxShadow: '0 14px 32px rgba(15, 23, 42, 0.1)',
            }}
          >
            {qrImageUrl ? (
              <img
                src={qrImageUrl}
                alt={`QR Code ${bundle.storeTitle}`}
                style={{
                  width: isMobile ? '204px' : isTablet ? '224px' : '244px',
                  height: isMobile ? '204px' : isTablet ? '224px' : '244px',
                  display: 'block',
                }}
              />
            ) : (
              <div
                style={{
                  width: isMobile ? '204px' : isTablet ? '224px' : '244px',
                  height: isMobile ? '204px' : isTablet ? '224px' : '244px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#475569',
                  fontSize: '0.78rem',
                  textAlign: 'center',
                }}
              >
                QR belum tersedia
              </div>
            )}
          </div>
          <p
            style={{
              margin: 0,
              fontSize: '0.76rem',
              color: 'var(--text-secondary)',
              textAlign: 'center',
              lineHeight: 1.45,
              maxWidth: '310px',
            }}
          >
            Pindai kode QR atau unduh poster QR resolusi tinggi untuk cetak meja kasir dan kemasan.
          </p>
          <button
            type="button"
            data-share-action="download-qr"
            className="catavor-share-control"
            disabled={busyAction === 'download-qr' || !qrImageUrl}
            onClick={handleDownloadQrPoster}
            style={{
              width: '100%',
              maxWidth: isMobile ? '260px' : isTablet ? '286px' : '326px',
              minHeight: '44px',
              padding: '0.6rem 1.1rem',
              borderRadius: '0.75rem',
              border: '1px solid var(--border-hover)',
              backgroundColor: 'var(--bg-card)',
              color: 'var(--text-primary)',
              fontSize: '0.82rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              cursor: busyAction === 'download-qr' ? 'wait' : 'pointer',
            }}
          >
            <Download size={15} style={{ color: 'var(--primary-strong, var(--primary))' }} />
            <span>{busyAction === 'download-qr' ? 'Menyiapkan Poster QR...' : 'Unduh Poster QR (HD)'}</span>
          </button>
        </div>
      )}

      {/* TAB 2 (OR DIRECT FOR ITEM): KARTU STORY 9:16 + UNDUH KARTU INSIDE */}
      {(!isStoreMode || previewTab === 'story') && (
        <div
          data-share-preview="story"
          className="catavor-share-stage"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.7rem',
            padding: isMobile ? '1rem' : '0.85rem 1rem 0.95rem',
            borderRadius: '1rem',
            backgroundColor: 'var(--bg-deep)',
            border: '1px solid var(--border-light)',
          }}
        >
          <div
            className="catavor-share-story-frame"
            style={{
              width: isMobile
                ? '228px'
                : isTablet
                  ? 'clamp(220px, calc((90dvh - 280px) * 9 / 16), 288px)'
                  : 'clamp(228px, calc((90dvh - 280px) * 9 / 16), 316px)',
              maxWidth: '100%',
              aspectRatio: '9 / 16',
              borderRadius: '1.1rem',
              overflow: 'hidden',
              backgroundColor: 'transparent',
              boxShadow: '0 16px 38px rgba(15, 23, 42, 0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
            }}
          >
            {storyPreviewUrl ? (
              <img
                src={storyPreviewUrl}
                alt={`Pratinjau Kartu Story ${bundle.title}`}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  display: 'block',
                }}
              />
            ) : storyLoading ? (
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
            ) : (
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', padding: '1rem', textAlign: 'center' }}>
                Kartu Story siap diunduh
              </span>
            )}
          </div>
          <p
            style={{
              margin: 0,
              fontSize: '0.73rem',
              color: 'var(--text-secondary)',
              textAlign: 'center',
              lineHeight: 1.4,
              maxWidth: isMobile ? '280px' : '316px',
            }}
          >
            Format 9:16 HD (1080×1920) siap untuk Story, Status, atau Reels.
          </p>
          <button
            type="button"
            data-share-action="download-story"
            className="catavor-share-control"
            disabled={busyAction === 'download-story'}
            onClick={handleDownloadStoryPng}
            style={{
              width: '100%',
              maxWidth: isMobile ? '260px' : isTablet ? '288px' : '316px',
              minHeight: '44px',
              padding: '0.55rem 1.1rem',
              borderRadius: '0.75rem',
              border: '1px solid var(--border-hover)',
              backgroundColor: 'var(--bg-card)',
              color: 'var(--text-primary)',
              fontSize: '0.82rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              cursor: busyAction === 'download-story' ? 'wait' : 'pointer',
            }}
          >
            {busyAction === 'download-story' ? (
              <Loader2 size={15} className="animate-spin" style={{ color: 'var(--primary-strong, var(--primary))' }} />
            ) : (
              <Download size={15} style={{ color: 'var(--primary-strong, var(--primary))' }} />
            )}
            <span>{busyAction === 'download-story' ? 'Mengunduh Kartu...' : 'Unduh Kartu'}</span>
          </button>
        </div>
      )}
    </div>
  );

  // ===========================================================================
  // RIGHT / BOTTOM ACTIONS PANEL (EXACTLY 3 CLEAN ACTIONS)
  // ===========================================================================
  const actionsPanel = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', minWidth: 0 }}>
      <div
        style={{
          fontSize: '0.72rem',
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          color: 'var(--text-secondary)',
        }}
      >
        Opsi Bagikan
      </div>

      {/* Contextual Target Selector (Store Root vs Active Filter vs Direct About Page) */}
      {isStoreMode && (
        <div
          data-testid="share-scope-selector"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            {(
              [
                { id: 'catalog' as const, label: 'Katalog Utama' },
                ...(detectedPageFilters ? [{ id: 'filtered' as const, label: 'Hasil Filter Aktif' }] : []),
                { id: 'about' as const, label: 'Tentang Kami' },
              ]
            ).map((opt) => {
              const active = shareScope === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-share-scope={opt.id}
                  aria-pressed={active}
                  onClick={() => {
                    setShareScope(opt.id);
                    setCopiedLink(false);
                  }}
                  style={{
                    minHeight: (isMobile || isTablet) ? '44px' : '36px',
                    padding: '0.32rem 0.72rem',
                    borderRadius: '999px',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: active ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                    backgroundColor: active ? 'var(--primary)' : 'var(--bg-deep)',
                    color: active ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {shareScope === 'filtered' && filterSummaryText && (
            <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
              Filter aktif: <strong style={{ color: 'var(--text-primary)' }}>{filterSummaryText}</strong>
            </div>
          )}
          {shareScope === 'about' && (
            <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
              Penerima langsung diarahkan ke halaman profil Tentang Kami tanpa daftar item katalog.
            </div>
          )}
        </div>
      )}

      {/* Action 1: Bagikan ke Cerita / Story (fleksibel: IG Story, Status WA, FB Story, Reels) */}
      <button
        type="button"
        data-share-action="story"
        className="catavor-share-cta"
        disabled={busyAction === 'story'}
        onClick={handleStoryShare}
        style={{
          width: '100%',
          minHeight: '48px',
          padding: '0.75rem 1rem',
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
          cursor: busyAction === 'story' ? 'wait' : 'pointer',
          boxShadow: '0 6px 18px var(--primary-glow)',
          transition: 'transform 0.16s ease, opacity 0.16s ease',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem' }}>
          {busyAction === 'story' ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
          <span>{busyAction === 'story' ? 'Menyiapkan Kartu...' : 'Bagikan ke Cerita / Story'}</span>
        </span>
        <span
          style={{
            fontSize: '0.7rem',
            fontWeight: 700,
            padding: '0.18rem 0.5rem',
            borderRadius: '999px',
            backgroundColor: 'transparent',
            border: '1.5px solid color-mix(in srgb, var(--on-primary, #ffffff) 48%, transparent)',
            color: 'var(--on-primary, #ffffff)',
            flexShrink: 0,
          }}
        >
          9:16
        </span>
      </button>

      {/* Action 2: Bagikan ke Aplikasi Lainnya (Native Share OS / formatted message fallback) */}
      <button
        type="button"
        data-share-action="other-apps"
        className="catavor-share-control"
        onClick={handleShareOtherApps}
        style={{
          width: '100%',
          minHeight: '48px',
          padding: '0.72rem 1rem',
          borderRadius: '0.8rem',
          border: '1px solid var(--border-hover)',
          backgroundColor: 'var(--bg-deep)',
          color: 'var(--text-primary)',
          fontSize: '0.85rem',
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.55rem',
          cursor: 'pointer',
          transition: 'all 0.16s ease',
        }}
      >
        <Share2 size={17} style={{ color: 'var(--primary-strong, var(--primary))' }} />
        <span>Bagikan ke Aplikasi Lainnya</span>
      </button>

      {/* Action 3: Salin Link (Canonical URL strip + copy button) */}
      <div
        className="catavor-share-panel"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.45rem 0.5rem 0.45rem 0.85rem',
          borderRadius: '0.8rem',
          backgroundColor: 'var(--bg-deep)',
          border: '1px solid var(--border-light)',
        }}
      >
        <Link2 size={15} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
        <span
          title={effectiveShareUrl}
          style={{
            flex: 1,
            minWidth: 0,
            fontSize: '0.76rem',
            color: 'var(--text-secondary)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            fontFamily: 'monospace',
          }}
        >
          {effectiveShareUrl}
        </span>
        <button
          type="button"
          data-share-action="copy-link"
          className="catavor-share-control"
          onClick={handleCopyLink}
          style={{
            minHeight: (isMobile || isTablet) ? '44px' : '38px',
            padding: '0.35rem 0.8rem',
            borderRadius: '0.55rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)',
            color: copiedLink ? 'var(--primary-strong, var(--primary))' : 'var(--text-primary)',
            fontSize: '0.76rem',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          {copiedLink ? <Check size={14} /> : <Copy size={14} />}
          <span>{copiedLink ? 'Disalin' : 'Salin Link'}</span>
        </button>
      </div>

      {/* Live domain fallback notice when merchant's custom domain is not connected */}
      {verifiedDomainInfo?.mode === 'platform_fallback' && (
        <div
          data-share-domain-fallback="true"
          className="catavor-share-panel"
          style={{
            padding: '0.72rem 0.9rem',
            borderRadius: '0.75rem',
            backgroundColor: 'var(--status-warning-bg, rgba(217, 119, 6, 0.11))',
            border: '1px solid var(--status-warning-border, rgba(217, 119, 6, 0.30))',
            fontSize: '0.74rem',
            color: 'var(--text-primary)',
            lineHeight: 1.5,
          }}
        >
          {verifiedDomainInfo.reason || 'Custom domain belum terhubung. Tautan dan QR otomatis menggunakan domain cadangan Catavor agar tetap dapat dibuka.'}
        </div>
      )}

      {/* Subtle guidance note */}
      <div
        className="catavor-share-panel"
        style={{
          padding: '0.75rem 0.9rem',
          borderRadius: '0.75rem',
          backgroundColor: 'var(--bg-deep)',
          border: '1px solid var(--border-light)',
          fontSize: '0.74rem',
          color: 'var(--text-secondary)',
          lineHeight: 1.5,
        }}
      >
        Pesan yang dibagikan ke WhatsApp atau aplikasi lain otomatis dilengkapi template rapi beserta informasi {isStoreMode ? 'profil katalog' : 'nama item, harga, dan tautan langsung'}.
      </div>
    </div>
  );

  // ===========================================================================
  // EMBEDDED MODE (used inside Mobile Admin/About QRCodeMobileSubPage)
  // ===========================================================================
  if (embedded) {
    return (
      <div
        data-unified-share-embedded={formFactor}
        data-share-kind={target.kind}
        className="catavor-share-shell"
        style={{
          width: '100%',
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-light)',
          borderRadius: '1.15rem',
          padding: '1.1rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.15rem',
          boxSizing: 'border-box',
        }}
      >
        {previewStage}
        {actionsPanel}
      </div>
    );
  }

  // ===========================================================================
  // MOBILE: SLIDE-UP BOTTOM SHEET (60/120 FPS PHYSICS, NO HEADER X BUTTON)
  // ===========================================================================
  if (isMobile) {
    const handleSheetTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
      if (e.touches.length === 0) return;
      dragStartYRef.current = e.touches[0].clientY;
      setIsSheetDragging(true);
    };

    const handleSheetTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
      if (dragStartYRef.current === null || e.touches.length === 0) return;
      const delta = e.touches[0].clientY - dragStartYRef.current;
      const nextY = delta >= 0 ? delta : -24 * (1 - Math.exp(delta / 80));
      setSheetDragY(nextY);
    };

    const handleSheetTouchEnd = () => {
      if (dragStartYRef.current === null) return;
      dragStartYRef.current = null;
      setIsSheetDragging(false);
      if (sheetDragY >= 70) {
        closeMobileSheet();
      } else {
        setSheetDragY(0);
      }
    };

    return (
      <div
        data-unified-share-page="mobile"
        data-share-kind={target.kind}
        role="dialog"
        aria-modal="true"
        aria-labelledby="unified-share-title-mobile"
        onClick={closeMobileSheet}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 100020,
          height: '100dvh',
          width: '100%',
          backgroundColor: 'rgba(15, 23, 42, 0.62)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          boxSizing: 'border-box',
        }}
      >
        <div
          data-bottom-sheet="true"
          data-mobile-bottom-sheet="unified-share"
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'relative',
            width: '100%',
            maxHeight: '90dvh',
            backgroundColor: 'var(--bg-card)',
            color: 'var(--text-primary)',
            borderTopLeftRadius: '1.5rem',
            borderTopRightRadius: '1.5rem',
            borderTop: '1px solid var(--border-light)',
            boxShadow: '0 -12px 36px rgba(0, 0, 0, 0.28)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'visible',
            boxSizing: 'border-box',
            transform: isSheetClosing ? 'translateY(100%)' : `translateY(${sheetDragY}px)`,
            transition: isSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
            willChange: 'transform',
          }}
        >
          {/* Solid Bottom Apron to cover elastic upward rubber-band overdrag */}
          <div
            aria-hidden="true"
            data-sheet-apron="true"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: '-64px',
              height: '65px',
              backgroundColor: 'var(--bg-card)',
              pointerEvents: 'none',
            }}
          />

          {/* Drag Handle + Clean Header (NO close X button on mobile) */}
          <div
            data-sheet-drag-handle="true"
            onTouchStart={handleSheetTouchStart}
            onTouchMove={handleSheetTouchMove}
            onTouchEnd={handleSheetTouchEnd}
            onTouchCancel={handleSheetTouchEnd}
            style={{
              flexShrink: 0,
              touchAction: 'none',
              userSelect: 'none',
              WebkitUserSelect: 'none',
              padding: '0.6rem 1.15rem 0.85rem',
              borderBottom: '1px solid var(--border-light)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
              cursor: 'grab',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <div
                style={{
                  width: '38px',
                  height: '5px',
                  borderRadius: '999px',
                  backgroundColor: 'var(--border-hover, rgba(148, 163, 184, 0.45))',
                }}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', minWidth: 0 }}>
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '0.75rem',
                  backgroundColor: 'var(--primary-glow)',
                  color: 'var(--primary-strong, var(--primary))',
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
                <h2
                  id="unified-share-title-mobile"
                  style={{
                    margin: 0,
                    fontSize: '1rem',
                    fontWeight: 800,
                    color: 'var(--text-primary)',
                    lineHeight: 1.25,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {modalTitle}
                </h2>
                <p
                  style={{
                    margin: '0.14rem 0 0 0',
                    fontSize: '0.76rem',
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
            ref={mobileScrollRef}
            className="catavor-share-shell"
            style={{
              flex: '1 1 auto',
              minHeight: 0,
              overflowY: 'auto',
              overflowX: 'hidden',
              WebkitOverflowScrolling: 'touch',
              overscrollBehavior: 'contain',
              padding: '1rem 1.15rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.15rem',
              boxSizing: 'border-box',
            }}
          >
            {previewStage}
            {actionsPanel}
          </div>

          {/* Sticky Bottom Footer with Safe-Area Floor */}
          <div
            data-sheet-footer="true"
            style={{
              flexShrink: 0,
              padding: '0.75rem 1.15rem calc(1.25rem + env(safe-area-inset-bottom, 0px))',
              borderTop: '1px solid var(--border-light)',
              backgroundColor: 'var(--bg-card)',
              boxSizing: 'border-box',
            }}
          >
            <button
              type="button"
              onClick={closeMobileSheet}
              style={{
                width: '100%',
                minHeight: '44px',
                borderRadius: '0.75rem',
                border: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-card-hover)',
                color: 'var(--text-primary)',
                fontSize: '0.86rem',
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
  // DESKTOP & TABLET: CENTERED FLOATING MODAL DIALOG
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
        padding: isTablet ? '0.9rem 1rem' : '1.25rem',
        boxSizing: 'border-box',
        overflow: 'hidden',
        animation: 'fadeIn 0.2s ease-out',
      }}
    >
      <div
        className="catavor-share-shell"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: isTablet ? '780px' : '880px',
          maxHeight: 'min(92dvh, 880px)',
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-light)',
          borderRadius: '1.25rem',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.35)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxSizing: 'border-box',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '1.1rem 1.45rem',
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
              data-share-icon-badge="true"
              className="catavor-share-icon-badge"
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '0.75rem',
                backgroundColor: 'var(--primary-glow)',
                color: 'var(--primary-strong, var(--primary))',
                border: '1px solid var(--border-light)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Share2 size={18} />
            </div>
            <div style={{ minWidth: 0 }}>
              <h3
                id="unified-share-title-desktop"
                style={{
                  margin: 0,
                  fontSize: '1.06rem',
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

        {/* Dedicated Scrollable Body wrapping Adaptive 2-Col / 1-Col Grid */}
        <div
          data-unified-share-scroll-body="true"
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            overflowX: 'hidden',
            WebkitOverflowScrolling: 'touch',
            overscrollBehavior: 'contain',
            touchAction: 'pan-y',
            padding: isTablet ? '1rem 1.15rem 1.25rem' : '1.05rem 1.45rem 1.35rem',
            boxSizing: 'border-box',
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
              gap: isTablet ? '1.15rem' : '1.45rem',
              alignItems: 'start',
              width: '100%',
              boxSizing: 'border-box',
            }}
          >
            {previewStage}
            {actionsPanel}
          </div>
        </div>
      </div>
    </div>
  );
};
