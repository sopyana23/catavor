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

export type BundleFormFactor = 'desktop' | 'tablet' | 'mobile';

export interface BundleBuildInfo {
  bundle: BundleFormFactor;
  asset: string;
}

const BUNDLE_ENTRY_SCRIPT_RE = /\/(desktop|tablet|mobile)\/assets\/(index-[A-Za-z0-9_-]+\.js)(?:[?#]|$)/i;
const RELOAD_LOOP_BREAKER_KEY = 'catavor_build_reload_target';
const PRELOAD_RELOAD_AT_KEY = 'catavor_preload_reload_at';
const STALE_BANNER_ID = 'catavor-stale-build-banner';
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

  const banner = document.createElement('div');
  banner.id = STALE_BANNER_ID;
  banner.setAttribute('role', 'status');
  banner.setAttribute('aria-live', 'polite');
  banner.setAttribute('data-target-build', effectiveAsset);
  banner.style.cssText = [
    'position:fixed',
    isCompactViewport ? 'left:12px;right:12px;bottom:16px' : 'right:20px;bottom:20px;max-width:420px',
    'z-index:2147483000',
    'background-color:var(--bg-card, #ffffff)',
    'color:var(--text-primary, #0f172a)',
    'border:1px solid var(--border-light, #cbd5e1)',
    'border-radius:12px',
    'padding:14px 16px',
    'box-shadow:0 12px 32px rgba(15, 23, 42, 0.18)',
    'font-family:var(--font-body, Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif)',
    'display:flex',
    'flex-direction:column',
    'gap:12px',
  ].join(';');

  const headerRow = document.createElement('div');
  headerRow.style.cssText = 'display:flex;align-items:flex-start;gap:12px;';

  const iconWrap = document.createElement('div');
  iconWrap.style.cssText = [
    'width:36px',
    'height:36px',
    'border-radius:8px',
    'background-color:color-mix(in srgb, var(--primary, #059669) 12%, var(--bg-card, #ffffff))',
    'border:1px solid color-mix(in srgb, var(--primary, #059669) 35%, var(--border-light, #cbd5e1))',
    'color:var(--primary, #059669)',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'flex-shrink:0',
  ].join(';');
  iconWrap.appendChild(createRefreshIconSvg());

  const textWrap = document.createElement('div');
  textWrap.style.cssText = 'display:flex;flex-direction:column;gap:4px;min-width:0;';

  const title = document.createElement('div');
  title.textContent = 'Pembaruan aplikasi tersedia';
  title.style.cssText = 'font-size:14px;font-weight:600;line-height:1.35;color:var(--text-primary, #0f172a);';

  const desc = document.createElement('div');
  desc.textContent = 'Versi Catavor terbaru sudah aktif di server. Muat ulang tab ini agar sesi dan fitur tetap sinkron.';
  desc.style.cssText = 'font-size:13px;line-height:1.45;color:var(--text-secondary, #475569);';

  textWrap.appendChild(title);
  textWrap.appendChild(desc);
  headerRow.appendChild(iconWrap);
  headerRow.appendChild(textWrap);

  const actionsRow = document.createElement('div');
  actionsRow.style.cssText = 'display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;';

  const laterBtn = document.createElement('button');
  laterBtn.type = 'button';
  laterBtn.textContent = 'Nanti';
  laterBtn.style.cssText = [
    'min-height:44px',
    'padding:0 16px',
    'border-radius:8px',
    'border:1px solid var(--border-light, #cbd5e1)',
    'background-color:var(--bg-deep, transparent)',
    'color:var(--text-primary, #0f172a)',
    'font-size:13px',
    'font-weight:500',
    'cursor:pointer',
  ].join(';');
  laterBtn.addEventListener('click', () => {
    bannerDismissedForAsset = effectiveAsset;
    banner.remove();
  });

  const reloadBtn = document.createElement('button');
  reloadBtn.type = 'button';
  reloadBtn.textContent = 'Muat Ulang';
  reloadBtn.style.cssText = [
    'min-height:44px',
    'padding:0 18px',
    'border-radius:8px',
    'border:1px solid var(--primary, #059669)',
    'background-color:var(--primary, #059669)',
    'color:#ffffff',
    'font-size:13px',
    'font-weight:600',
    'cursor:pointer',
  ].join(';');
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
