export interface ParsedVideoInfo {
  platform: 'youtube' | 'tiktok' | 'instagram' | 'facebook' | 'twitter' | 'pinterest' | 'direct' | 'unknown';
  embedUrl: string;
  originalUrl: string;
  platformLabel: string;
  isValid: boolean;
  creatorHandle?: string;
  isNativeIframeSupported: boolean;
  brandAccent: string;
  brandGlow: string;
  badgeBg: string;
  badgeText: string;
  badgeIcon: string;
  cardBackground: string;
}

const DEFAULT_BRAND_ACCENT = 'var(--primary, #10b981)';
const DEFAULT_BRAND_GLOW = 'var(--primary-glow, rgba(16, 185, 129, 0.35))';
const DEFAULT_BADGE_BG = 'var(--primary-glow, rgba(16, 185, 129, 0.15))';
const DEFAULT_CARD_BG = 'var(--card-bg-gradient, var(--bg-card, #0f172a))';

function hostMatches(host: string, domains: readonly string[]): boolean {
  return domains.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

function buildParsedVideoInfo(
  fields: Omit<
    ParsedVideoInfo,
    'isValid' | 'brandAccent' | 'brandGlow' | 'badgeBg' | 'badgeIcon' | 'cardBackground'
  >
): ParsedVideoInfo {
  return {
    ...fields,
    isValid: true,
    brandAccent: DEFAULT_BRAND_ACCENT,
    brandGlow: DEFAULT_BRAND_GLOW,
    badgeBg: DEFAULT_BADGE_BG,
    badgeIcon: '',
    cardBackground: DEFAULT_CARD_BG,
  };
}

export function parseVideoUrl(url: string | null | undefined): ParsedVideoInfo | null {
  if (!url || typeof url !== 'string') return null;
  const cleaned = Array.from(url)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code > 0x1f && code !== 0x7f;
    })
    .join('')
    .trim();
  if (!cleaned) return null;

  try {
    const parsedUrl = new URL(cleaned);
    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
      return null;
    }

    const host = parsedUrl.hostname.toLowerCase();
    const safeHref = parsedUrl.href;
    const pathname = parsedUrl.pathname;

    // 1. YouTube & YouTube Shorts (Native iframe supported & reliable)
    if (hostMatches(host, ['youtube.com', 'youtube-nocookie.com', 'youtu.be'])) {
      let videoId: string | null = null;
      if (hostMatches(host, ['youtu.be'])) {
        const seg = pathname.replace(/^\/+/, '').split('/')[0] || '';
        if (/^[a-zA-Z0-9_-]{11}$/.test(seg)) videoId = seg;
      } else {
        const qId = parsedUrl.searchParams.get('v') || '';
        if (/^[a-zA-Z0-9_-]{11}$/.test(qId)) {
          videoId = qId;
        } else {
          const pathMatch = pathname.match(/^\/(?:shorts|embed|live)\/([a-zA-Z0-9_-]{11})(?:\/|$)/i);
          if (pathMatch && pathMatch[1]) {
            videoId = pathMatch[1];
          }
        }
      }
      if (videoId) {
        const isShorts = pathname.toLowerCase().includes('/shorts');
        return buildParsedVideoInfo({
          platform: 'youtube',
          embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=0&rel=0&modestbranding=1`,
          originalUrl: safeHref,
          platformLabel: isShorts ? 'YouTube Shorts' : 'YouTube Video',
          isNativeIframeSupported: true,
          badgeText: isShorts ? 'YouTube Shorts' : 'YouTube Video',
        });
      }
    }

    // 2. TikTok
    if (hostMatches(host, ['tiktok.com'])) {
      const handleMatch = pathname.match(/^\/@([a-zA-Z0-9_.-]+)/);
      const handle = handleMatch && handleMatch[1] ? `@${handleMatch[1]}` : undefined;
      return buildParsedVideoInfo({
        platform: 'tiktok',
        embedUrl: '',
        originalUrl: safeHref,
        platformLabel: 'TikTok',
        creatorHandle: handle,
        isNativeIframeSupported: false,
        badgeText: 'TikTok Video',
      });
    }

    // 3. Instagram Reels / Posts / TV
    if (hostMatches(host, ['instagram.com'])) {
      const handleMatch = pathname.match(/^\/([a-zA-Z0-9_.-]+)\/(?:reel|p)\//i);
      const handle =
        handleMatch && handleMatch[1] && !['reel', 'p', 'tv', 'stories'].includes(handleMatch[1].toLowerCase())
          ? `@${handleMatch[1]}`
          : undefined;
      const isReel = pathname.toLowerCase().includes('/reel');
      return buildParsedVideoInfo({
        platform: 'instagram',
        embedUrl: '',
        originalUrl: safeHref,
        platformLabel: 'Instagram',
        creatorHandle: handle,
        isNativeIframeSupported: false,
        badgeText: isReel ? 'Instagram Reel' : 'Instagram Video',
      });
    }

    // 4. Facebook Video / Reels
    if (hostMatches(host, ['facebook.com', 'fb.watch'])) {
      const isReel = pathname.toLowerCase().includes('/reel');
      return buildParsedVideoInfo({
        platform: 'facebook',
        embedUrl: '',
        originalUrl: safeHref,
        platformLabel: 'Facebook',
        isNativeIframeSupported: false,
        badgeText: isReel ? 'Facebook Reel' : 'Facebook Video',
      });
    }

    // 5. X / Twitter Video
    if (hostMatches(host, ['twitter.com', 'x.com'])) {
      const handleMatch = pathname.match(/^\/([a-zA-Z0-9_]+)\/status/i);
      const handle =
        handleMatch && handleMatch[1] && handleMatch[1].toLowerCase() !== 'i' ? `@${handleMatch[1]}` : undefined;
      return buildParsedVideoInfo({
        platform: 'twitter',
        embedUrl: '',
        originalUrl: safeHref,
        platformLabel: 'X (Twitter)',
        creatorHandle: handle,
        isNativeIframeSupported: false,
        badgeText: 'Video di X',
      });
    }

    // 6. Pinterest Video
    if (hostMatches(host, ['pinterest.com', 'pin.it'])) {
      return buildParsedVideoInfo({
        platform: 'pinterest',
        embedUrl: '',
        originalUrl: safeHref,
        platformLabel: 'Pinterest',
        isNativeIframeSupported: false,
        badgeText: 'Pinterest Video',
      });
    }

    // 7. Direct MP4 / WebM / Generic HTTP(S) Video URL
    const isDirectFile = /\.(mp4|webm|mov|ogg)$/i.test(pathname);
    return buildParsedVideoInfo({
      platform: 'direct',
      embedUrl: safeHref,
      originalUrl: safeHref,
      platformLabel: 'Video Showcase',
      isNativeIframeSupported: isDirectFile,
      badgeText: 'Video Produk',
    });
  } catch {
    return null;
  }
}
