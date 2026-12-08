/**
 * Shared SPA Build Version & Stale-Tab Auto-Heal Coordinator.
 *
 * Responsibilities:
 * 1. Identify the currently loaded bundle ('desktop' | 'tablet' | 'mobile') and entry asset filename.
 * 2. Observe `X-App-Build` headers from backend responses and peer-tab build hints (verified via HEAD /health).
 * 3. Quarantine outdated tabs immediately so they never broadcast passive LOGOUT to newer healthy tabs.
 * 4. Auto-reload hidden safe tabs once per target build (loop-breaker via sessionStorage),
 *    or render a non-intrusive Slate enterprise update banner on visible tabs without wiping active inputs.
 * 5. Recover cleanly from Vite dynamic chunk preload failures (`vite:preloadError`) with a 30s cooldown.
 */

import { isOnActiveCustomDomain } from '../custom-domain/hostContext.ts';

export type BundleFormFactor = 'desktop' | 'tablet' | 'mobile';
export type StaleBannerContext = 'public-store' | 'platform-or-admin';
export type StaleBannerSurfaceStyle = 'default' | 'hairline' | 'elevated' | 'sharp' | 'glass';

export interface StaleBannerCopy {
  title: string;
  description: string;
  laterLabel: string;
  reloadLabel: string;
}

export interface StaleBannerSurfaceTokens {
  surfaceStyle: StaleBannerSurfaceStyle;
  containerBg: string;
  backdropFilter: string;
  border: string;
  borderRadius: string;
  boxShadow: string;
  iconRadius: string;
  buttonRadius: string;
  secondaryBtnBg: string;
  secondaryBtnBorder: string;
  primaryBtnBg: string;
  primaryBtnColor: string;
}

const RESERVED_PLATFORM_FIRST_SEGMENTS = new Set([
  'admin',
  'platform',
  'ops',
  'login',
  'register',
  'checkout',
  'catalogs',
  'explore',
  'pricing',
  'tentang-kami',
  'kontak',
  'bantuan',
  'terms',
  'privacy',
  'acceptable-use',
  'barang-terlarang',
  'ketentuan-langganan',
  'pedoman-transaksi',
  'standar-moderasi',
  'api',
]);

const VALID_STALE_SURFACES = new Set<StaleBannerSurfaceStyle>([
  'default',
  'hairline',
  'elevated',
  'sharp',
  'glass',
]);

export function resolveStaleBannerContext(
  pathname?: string | null,
  options?: { isCustomDomain?: boolean; hasStoreThemeMeta?: boolean },
): StaleBannerContext {
  const rawPath = String(
    pathname !== undefined
      ? pathname || '/'
      : typeof window !== 'undefined'
        ? window.location.pathname
        : '/',
  )
    .trim()
    .toLowerCase();

  const segments = rawPath.split('/').filter(Boolean);

  // Admin / login / platform console paths ALWAYS stay in platform-or-admin context
  if (
    segments.includes('admin') ||
    segments[0] === 'platform' ||
    segments[0] === 'ops' ||
    segments[0] === 'login' ||
    (segments.length >= 2 && segments[1] === 'login')
  ) {
    return 'platform-or-admin';
  }

  const customDomain =
    options?.isCustomDomain !== undefined
      ? options.isCustomDomain
      : isOnActiveCustomDomain();

  if (customDomain) {
    return 'public-store';
  }

  if (segments.length === 0) {
    return 'platform-or-admin';
  }

  if (RESERVED_PLATFORM_FIRST_SEGMENTS.has(segments[0])) {
    return 'platform-or-admin';
  }

  const hasStoreMeta =
    options?.hasStoreThemeMeta !== undefined
      ? options.hasStoreThemeMeta
      : typeof document !== 'undefined' &&
        Boolean(document.querySelector('meta[name="catavor-store-theme"]'));

  if (hasStoreMeta || segments.length >= 1) {
    return 'public-store';
  }

  return 'platform-or-admin';
}

export function resolveStaleBannerCopy(context: StaleBannerContext): StaleBannerCopy {
  if (context === 'public-store') {
    return {
      title: 'Pembaruan halaman tersedia',
      description:
        'Versi terbaru halaman katalog ini sudah tersedia. Muat ulang agar tampilan dan fitur tetap berjalan optimal.',
      laterLabel: 'Nanti',
      reloadLabel: 'Muat Ulang',
    };
  }
  return {
    title: 'Pembaruan aplikasi tersedia',
    description:
      'Versi Catavor terbaru sudah aktif di server. Muat ulang tab ini agar sesi dan fitur tetap sinkron.',
    laterLabel: 'Nanti',
    reloadLabel: 'Muat Ulang',
  };
}

export function resolveStaleBannerSurfaceTokens(
  context: StaleBannerContext,
  rawSurface?: string | null,
): StaleBannerSurfaceTokens {
  const cleanSurface = String(rawSurface || '').trim().toLowerCase() as StaleBannerSurfaceStyle;
  const surfaceStyle: StaleBannerSurfaceStyle =
    context === 'public-store' && VALID_STALE_SURFACES.has(cleanSurface)
      ? cleanSurface
      : 'default';

  if (context !== 'public-store') {
    return {
      surfaceStyle: 'default',
      containerBg: 'var(--bg-card, #ffffff)',
      backdropFilter: '',
      border: '1px solid var(--border-light, #cbd5e1)',
      borderRadius: '12px',
      boxShadow: '0 12px 32px rgba(15, 23, 42, 0.18)',
      iconRadius: '8px',
      buttonRadius: '8px',
      secondaryBtnBg: 'var(--bg-deep, transparent)',
      secondaryBtnBorder: '1px solid var(--border-light, #cbd5e1)',
      primaryBtnBg: 'var(--primary, #2563eb)',
      primaryBtnColor: 'var(--on-primary, #ffffff)',
    };
  }

  switch (surfaceStyle) {
    case 'elevated':
      return {
        surfaceStyle,
        containerBg: 'var(--bg-card, #ffffff)',
        backdropFilter: '',
        border: '1px solid var(--border-light, #cbd5e1)',
        borderRadius: '18px',
        boxShadow: 'var(--shadow-lg, 0 18px 40px rgba(15, 23, 42, 0.16))',
        iconRadius: '999px',
        buttonRadius: '999px',
        secondaryBtnBg: 'var(--bg-deep, transparent)',
        secondaryBtnBorder: '1px solid var(--border-light, #cbd5e1)',
        primaryBtnBg: 'var(--primary, #2563eb)',
        primaryBtnColor: 'var(--on-primary, #ffffff)',
      };
    case 'hairline':
      return {
        surfaceStyle,
        containerBg: 'var(--bg-card, #ffffff)',
        backdropFilter: '',
        border: '1px solid var(--border-hover, #cbd5e1)',
        borderRadius: '12px',
        boxShadow: 'var(--shadow-md, 0 10px 26px rgba(15, 23, 42, 0.08))',
        iconRadius: '8px',
        buttonRadius: '8px',
        secondaryBtnBg: 'var(--bg-deep, transparent)',
        secondaryBtnBorder: '1px solid var(--border-light, #cbd5e1)',
        primaryBtnBg: 'var(--primary, #2563eb)',
        primaryBtnColor: 'var(--on-primary, #ffffff)',
      };
    case 'sharp':
      return {
        surfaceStyle,
        containerBg: 'var(--bg-card, #ffffff)',
        backdropFilter: '',
        border: '1.5px solid var(--border-hover, #94a3b8)',
        borderRadius: '4px',
        boxShadow: 'none',
        iconRadius: '4px',
        buttonRadius: '4px',
        secondaryBtnBg: 'var(--bg-deep, transparent)',
        secondaryBtnBorder: '1.5px solid var(--border-light, #cbd5e1)',
        primaryBtnBg: 'var(--primary, #2563eb)',
        primaryBtnColor: 'var(--on-primary, #ffffff)',
      };
    case 'glass':
      return {
        surfaceStyle,
        containerBg: 'color-mix(in srgb, var(--bg-card, #ffffff) 82%, transparent)',
        backdropFilter: 'blur(18px)',
        border: '1px solid var(--border-hover, rgba(255, 255, 255, 0.28))',
        borderRadius: '16px',
        boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.16), var(--shadow-lg, 0 16px 36px rgba(15, 23, 42, 0.16))',
        iconRadius: '10px',
        buttonRadius: '10px',
        secondaryBtnBg: 'color-mix(in srgb, var(--bg-deep, #f8fafc) 76%, transparent)',
        secondaryBtnBorder: '1px solid var(--border-light, #cbd5e1)',
        primaryBtnBg: 'var(--primary, #2563eb)',
        primaryBtnColor: 'var(--on-primary, #ffffff)',
      };
    case 'default':
    default:
      return {
        surfaceStyle: 'default',
        containerBg: 'var(--bg-card, #ffffff)',
        backdropFilter: '',
        border: '1px solid var(--border-light, #cbd5e1)',
        borderRadius: '12px',
        boxShadow: 'var(--shadow-lg, 0 12px 32px rgba(15, 23, 42, 0.18))',
        iconRadius: '8px',
        buttonRadius: '8px',
        secondaryBtnBg: 'var(--bg-deep, transparent)',
        secondaryBtnBorder: '1px solid var(--border-light, #cbd5e1)',
        primaryBtnBg: 'var(--primary, #2563eb)',
        primaryBtnColor: 'var(--on-primary, #ffffff)',
      };
  }
}

export interface BundleBuildInfo {
  bundle: BundleFormFactor;
  asset: string;
}

const BUNDLE_ENTRY_SCRIPT_RE = /\/(desktop|tablet|mobile)\/assets\/(index-[A-Za-z0-9_-]+\.js)(?:[?#]|$)/i;
const RELOAD_LOOP_BREAKER_KEY = 'catavor_build_reload_target';
const PRELOAD_RELOAD_AT_KEY = 'catavor_preload_reload_at';
const STALE_BANNER_ID = 'catavor-stale-build-banner';
/**
 * Layered above all page headers/sticky bars (<= 1000) across Desktop, Tablet, and Mobile,
 * while staying cleanly beneath CookieConsentBanner (9990) and all modals/bottom sheets (>= 9500)
 * so the non-intrusive update prompt never obscures active modal CTA buttons.
 */
export const STALE_BANNER_Z_INDEX = 9400;
const PEER_VERIFY_THROTTLE_MS = 10_000;
const PRELOAD_RELOAD_COOLDOWN_MS = 30_000;

let cachedBundleBuild: BundleBuildInfo | null | undefined;
let currentTabStale = false;
let latestServerAsset: string | null = null;
let bannerDismissedForAsset: string | null = null;
let visibilityListenerInstalled = false;
let preloadGuardInstalled = false;
let lastPeerVerifyAt = 0;
let peerVerifyInFlight: Promise<boolean> | null = null;

/**
 * Returns the loaded SPA bundle form-factor and Vite entry script filename, or null in dev mode.
 */
export function getCurrentBundleBuild(): BundleBuildInfo | null {
  if (cachedBundleBuild !== undefined) {
    return cachedBundleBuild;
  }
  if (typeof document === 'undefined') {
    return null;
  }
  try {
    const scripts = document.querySelectorAll('script[src]');
    for (let i = 0; i < scripts.length; i++) {
      const src = scripts[i].getAttribute('src') || '';
      const match = src.match(BUNDLE_ENTRY_SCRIPT_RE);
      if (match && match[1] && match[2]) {
        const bundle = match[1].toLowerCase() as BundleFormFactor;
        cachedBundleBuild = { bundle, asset: match[2] };
        return cachedBundleBuild;
      }
    }
  } catch {
    // Ignore DOM access issues
  }
  cachedBundleBuild = null;
  return null;
}

/**
 * Parses backend `X-App-Build` header (`desktop=index-a.js,tablet=index-b.js,mobile=index-c.js`).
 */
export function parseServerBuildHeader(headerValue: string | null | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!headerValue) return result;
  const segments = headerValue.split(',');
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i].trim();
    if (!seg) continue;
    const eqIdx = seg.indexOf('=');
    if (eqIdx <= 0 || eqIdx === seg.length - 1) continue;
    const key = seg.slice(0, eqIdx).trim().toLowerCase();
    const val = seg.slice(eqIdx + 1).trim();
    if (key && val) {
      result[key] = val;
    }
  }
  return result;
}

/**
 * Returns true once this tab has confirmed its loaded bundle asset is older than the active server build.
 * Quarantined stale tabs are blocked from emitting passive LOGOUT events to sibling tabs.
 */
export function isCurrentTabBuildStale(): boolean {
  return currentTabStale;
}

function isEditableElement(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName?.toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  return (el as HTMLElement).isContentEditable === true;
}

/**
 * Determines whether silently reloading this tab will not discard unsaved user input or open modals.
 */
export function canSilentReloadSafely(): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return false;
  }
  if (document.visibilityState !== 'hidden') {
    return false;
  }
  if (isEditableElement(document.activeElement)) {
    return false;
  }
  try {
    const path = (window.location.pathname || '').toLowerCase();
    if (path.includes('/checkout') || path.includes('/register')) {
      return false;
    }
    if (document.querySelector('[role="dialog"], [aria-modal="true"]')) {
      return false;
    }
    const textareas = document.querySelectorAll('textarea');
    for (let i = 0; i < textareas.length; i++) {
      if ((textareas[i].value || '').trim().length > 0) {
        return false;
      }
    }
  } catch {
    return false;
  }
  return true;
}

/**
 * Triggers window.location.reload() at most once per target build asset (loop breaker).
 * Returns true if reload was initiated, false if already attempted for this target asset.
 */
export function triggerReloadOnceForAsset(targetAsset: string): boolean {
  if (typeof window === 'undefined' || !targetAsset) return false;
  try {
    if (typeof sessionStorage !== 'undefined') {
      const lastAttempted = sessionStorage.getItem(RELOAD_LOOP_BREAKER_KEY);
      if (lastAttempted === targetAsset) {
        return false;
      }
      sessionStorage.setItem(RELOAD_LOOP_BREAKER_KEY, targetAsset);
    }
  } catch {
    // Proceed even if sessionStorage is restricted
  }
  window.location.reload();
  return true;
}

function createRefreshIconSvg(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.75');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const path1 = document.createElementNS(ns, 'path');
  path1.setAttribute('d', 'M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8');
  const path2 = document.createElementNS(ns, 'path');
  path2.setAttribute('d', 'M3 3v5h5');
  const path3 = document.createElementNS(ns, 'path');
  path3.setAttribute('d', 'M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16');
  const path4 = document.createElementNS(ns, 'path');
  path4.setAttribute('d', 'M16 16h5v5');

  svg.appendChild(path1);
  svg.appendChild(path2);
  svg.appendChild(path3);
  svg.appendChild(path4);
  return svg;
}

/**
 * Renders a non-intrusive, zero-emoji Slate enterprise update banner so users with active forms
 * or open work can choose when to reload.
 */
export function renderStaleBuildBanner(targetAsset?: string): void {
  if (typeof document === 'undefined' || !document.body) return;
  const effectiveAsset = targetAsset || latestServerAsset || 'latest';
  if (bannerDismissedForAsset === effectiveAsset) return;
  if (document.getElementById(STALE_BANNER_ID)) return;

  const isCompactViewport = typeof window !== 'undefined' && window.innerWidth < 640;
  const bannerContext = resolveStaleBannerContext();
  const copy = resolveStaleBannerCopy(bannerContext);
  const domSurface = document.documentElement?.getAttribute('data-surface') || null;

  let bottomPx = isCompactViewport ? 16 : 20;
  if (isCompactViewport && typeof window !== 'undefined') {
    try {
      const footerSticky = document.querySelector('[data-bottom-sticky="true"]') as HTMLElement | null;
      if (footerSticky) {
        const rect = footerSticky.getBoundingClientRect();
        if (rect.height > 0 && rect.top < window.innerHeight) {
          bottomPx = Math.max(bottomPx, Math.ceil(window.innerHeight - rect.top) + 12);
        }
      }
    } catch {
      // Ignore DOM measurement errors
    }
  }

  const banner = document.createElement('div');
  banner.id = STALE_BANNER_ID;
  banner.setAttribute('role', 'status');
  banner.setAttribute('aria-live', 'polite');
  banner.setAttribute('data-non-modal-banner', 'true');
  banner.setAttribute('data-target-build', effectiveAsset);
  banner.setAttribute('data-update-context', bannerContext);

  const headerRow = document.createElement('div');
  headerRow.style.cssText = 'display:flex;align-items:flex-start;gap:12px;';

  const iconWrap = document.createElement('div');
  iconWrap.appendChild(createRefreshIconSvg());

  const textWrap = document.createElement('div');
  textWrap.style.cssText = 'display:flex;flex-direction:column;gap:4px;min-width:0;';

  const title = document.createElement('div');
  title.textContent = copy.title;
  title.style.cssText = 'font-size:14px;font-weight:700;line-height:1.35;color:var(--text-primary, #0f172a);';

  const desc = document.createElement('div');
  desc.textContent = copy.description;
  desc.style.cssText = 'font-size:13px;line-height:1.45;color:var(--text-secondary, #475569);';

  textWrap.appendChild(title);
  textWrap.appendChild(desc);
  headerRow.appendChild(iconWrap);
  headerRow.appendChild(textWrap);

  const actionsRow = document.createElement('div');
  actionsRow.style.cssText = 'display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;';

  const laterBtn = document.createElement('button');
  laterBtn.type = 'button';
  laterBtn.textContent = copy.laterLabel;

  const reloadBtn = document.createElement('button');
  reloadBtn.type = 'button';
  reloadBtn.textContent = copy.reloadLabel;

  const applyBannerSurfaceStyles = (rawSurface: string | null) => {
    const activeTokens = resolveStaleBannerSurfaceTokens(bannerContext, rawSurface);
    banner.setAttribute('data-update-surface', activeTokens.surfaceStyle);

    const bannerStyles = [
      'position:fixed',
      isCompactViewport
        ? `left:12px;right:12px;bottom:${bottomPx}px`
        : `right:20px;bottom:${bottomPx}px;max-width:420px`,
      `z-index:${STALE_BANNER_Z_INDEX}`,
      `background-color:${activeTokens.containerBg}`,
      'color:var(--text-primary, #0f172a)',
      `border:${activeTokens.border}`,
      `border-radius:${activeTokens.borderRadius}`,
      'padding:14px 16px',
      `box-shadow:${activeTokens.boxShadow}`,
      'font-family:var(--font-body, Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif)',
      'display:flex',
      'flex-direction:column',
      'gap:12px',
      'box-sizing:border-box',
    ];
    if (activeTokens.backdropFilter) {
      bannerStyles.push(`backdrop-filter:${activeTokens.backdropFilter}`);
      bannerStyles.push(`-webkit-backdrop-filter:${activeTokens.backdropFilter}`);
    }
    banner.style.cssText = bannerStyles.join(';');

    iconWrap.style.cssText = [
      'width:36px',
      'height:36px',
      `border-radius:${activeTokens.iconRadius}`,
      `background-color:color-mix(in srgb, ${activeTokens.primaryBtnBg} 12%, var(--bg-card, #ffffff))`,
      `border:1px solid color-mix(in srgb, ${activeTokens.primaryBtnBg} 30%, var(--border-light, #cbd5e1))`,
      `color:${activeTokens.primaryBtnBg}`,
      'display:flex',
      'align-items:center',
      'justify-content:center',
      'flex-shrink:0',
    ].join(';');

    laterBtn.style.cssText = [
      'min-height:44px',
      'padding:0 16px',
      `border-radius:${activeTokens.buttonRadius}`,
      `border:${activeTokens.secondaryBtnBorder}`,
      `background-color:${activeTokens.secondaryBtnBg}`,
      'color:var(--text-primary, #0f172a)',
      'font-size:13px',
      'font-weight:600',
      'cursor:pointer',
    ].join(';');

    reloadBtn.style.cssText = [
      'min-height:44px',
      'padding:0 18px',
      `border-radius:${activeTokens.buttonRadius}`,
      `border:1px solid ${activeTokens.primaryBtnBg}`,
      `background-color:${activeTokens.primaryBtnBg}`,
      `color:${activeTokens.primaryBtnColor}`,
      'font-size:13px',
      'font-weight:700',
      'cursor:pointer',
    ].join(';');
  };

  applyBannerSurfaceStyles(domSurface);

  let surfaceObserver: MutationObserver | null = null;
  if (
    bannerContext === 'public-store' &&
    typeof MutationObserver !== 'undefined' &&
    document.documentElement
  ) {
    surfaceObserver = new MutationObserver(() => {
      if (!document.body.contains(banner)) {
        surfaceObserver?.disconnect();
        return;
      }
      applyBannerSurfaceStyles(document.documentElement.getAttribute('data-surface'));
    });
    surfaceObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-surface'],
    });
  }

  laterBtn.addEventListener('click', () => {
    bannerDismissedForAsset = effectiveAsset;
    surfaceObserver?.disconnect();
    banner.remove();
  });
  reloadBtn.addEventListener('click', () => {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(RELOAD_LOOP_BREAKER_KEY);
      }
    } catch {
      // Ignore storage access issues
    }
    window.location.reload();
  });

  actionsRow.appendChild(laterBtn);
  actionsRow.appendChild(reloadBtn);

  banner.appendChild(headerRow);
  banner.appendChild(actionsRow);
  document.body.appendChild(banner);
}

function ensureVisibilityHealingListener(): void {
  if (visibilityListenerInstalled || typeof document === 'undefined') return;
  visibilityListenerInstalled = true;

  document.addEventListener('visibilitychange', () => {
    if (!currentTabStale || !latestServerAsset) return;
    if (document.visibilityState === 'hidden') {
      if (bannerDismissedForAsset !== latestServerAsset && canSilentReloadSafely()) {
        triggerReloadOnceForAsset(latestServerAsset);
      }
    } else if (document.visibilityState === 'visible') {
      renderStaleBuildBanner(latestServerAsset);
    }
  });
}

/**
 * Inspects an `X-App-Build` response header from the server.
 * Returns true when a build mismatch for the current form-factor is detected.
 */
export function observeServerBuildHeader(headerValue: string | null | undefined): boolean {
  if (!headerValue) return false;
  const current = getCurrentBundleBuild();
  if (!current) return false;

  const parsed = parseServerBuildHeader(headerValue);
  const serverAsset = parsed[current.bundle];
  if (!serverAsset || serverAsset === current.asset) {
    return false;
  }

  currentTabStale = true;
  latestServerAsset = serverAsset;
  ensureVisibilityHealingListener();

  if (canSilentReloadSafely()) {
    const reloaded = triggerReloadOnceForAsset(serverAsset);
    if (reloaded) {
      return true;
    }
  }

  if (typeof document !== 'undefined' && document.visibilityState !== 'hidden') {
    renderStaleBuildBanner(serverAsset);
  }
  return true;
}

/**
 * Observes a peer tab's reported bundle + asset from BroadcastChannel/StorageEvent.
 * Never trusts peer hints blindly (prevents ping-pong between old and new tabs);
 * verifies authoritatively via throttled `HEAD /health` so only the truly stale tab marks itself stale.
 */
export function observePeerTabBuild(peerBundle?: string, peerAsset?: string): void {
  if (typeof window === 'undefined' || !peerBundle || !peerAsset) return;
  const current = getCurrentBundleBuild();
  if (!current) return;
  if (peerBundle.toLowerCase() !== current.bundle || peerAsset === current.asset) {
    return;
  }
  if (currentTabStale) return;

  const now = Date.now();
  if (peerVerifyInFlight || now - lastPeerVerifyAt < PEER_VERIFY_THROTTLE_MS) {
    return;
  }
  lastPeerVerifyAt = now;

  peerVerifyInFlight = (async () => {
    try {
      const res = await fetch('/health', {
        method: 'HEAD',
        cache: 'no-store',
        credentials: 'same-origin',
      });
      return observeServerBuildHeader(res.headers.get('X-App-Build'));
    } catch {
      return false;
    } finally {
      peerVerifyInFlight = null;
    }
  })();
}

/**
 * Installs an idempotent Vite `vite:preloadError` listener that recovers cleanly from
 * missing post-deploy lazy chunks with a 30-second cooldown to prevent reload loops.
 */
export function installPreloadErrorGuard(): void {
  if (preloadGuardInstalled || typeof window === 'undefined') return;
  preloadGuardInstalled = true;

  window.addEventListener('vite:preloadError', (event: Event) => {
    currentTabStale = true;
    const now = Date.now();
    let lastReloadAt = 0;
    try {
      if (typeof sessionStorage !== 'undefined') {
        lastReloadAt = Number(sessionStorage.getItem(PRELOAD_RELOAD_AT_KEY) || '0') || 0;
      }
    } catch {
      lastReloadAt = 0;
    }

    if (now - lastReloadAt >= PRELOAD_RELOAD_COOLDOWN_MS) {
      event.preventDefault();
      try {
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.setItem(PRELOAD_RELOAD_AT_KEY, String(now));
        }
      } catch {
        // Ignore storage errors
      }
      window.location.reload();
      return;
    }

    renderStaleBuildBanner(latestServerAsset || 'preload-recovery');
  });
}
