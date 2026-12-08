/**
 * On-demand loader for Google Identity Services (accounts.google.com/gsi/client).
 * Prevents public storefront routes (/:slug) from opening connections to Google
 * or downloading the GSI SDK until a user actually initiates Google Sign-In.
 */

const GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
const GSI_SCRIPT_ATTR = 'data-catavor-gsi-loader';

let inFlightGsiPromise: Promise<boolean> | null = null;

export function isGoogleIdentityReady(win: any = typeof window !== 'undefined' ? window : null): boolean {
  return Boolean(win?.google?.accounts?.oauth2?.initTokenClient);
}

export function resetGoogleIdentityLoaderForTest(): void {
  inFlightGsiPromise = null;
}

export function ensureGoogleIdentityClient(options?: {
  timeoutMs?: number;
  doc?: Document | null;
  win?: any;
}): Promise<boolean> {
  const win = options?.win !== undefined ? options.win : (typeof window !== 'undefined' ? window : null);
  const doc = options?.doc !== undefined ? options.doc : (typeof document !== 'undefined' ? document : null);
  const timeoutMs = typeof options?.timeoutMs === 'number' && options.timeoutMs > 0 ? options.timeoutMs : 2500;

  if (isGoogleIdentityReady(win)) {
    return Promise.resolve(true);
  }
  if (!doc || !doc.head) {
    return Promise.resolve(false);
  }
  if (inFlightGsiPromise) {
    return inFlightGsiPromise;
  }

  inFlightGsiPromise = new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (ready: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      inFlightGsiPromise = null;
      resolve(ready);
    };

    const timer = setTimeout(() => {
      finish(isGoogleIdentityReady(win));
    }, timeoutMs);

    const existing = doc.querySelector<HTMLScriptElement>(
      `script[${GSI_SCRIPT_ATTR}="1"], script[src="${GSI_SCRIPT_SRC}"]`,
    );
    if (existing) {
      if (isGoogleIdentityReady(win)) {
        finish(true);
        return;
      }
      existing.addEventListener('load', () => finish(isGoogleIdentityReady(win)), { once: true });
      existing.addEventListener('error', () => finish(false), { once: true });
      return;
    }

    const script = doc.createElement('script');
    script.src = GSI_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.setAttribute(GSI_SCRIPT_ATTR, '1');
    script.addEventListener('load', () => finish(isGoogleIdentityReady(win)), { once: true });
    script.addEventListener('error', () => finish(false), { once: true });
    doc.head.appendChild(script);
  });

  return inFlightGsiPromise;
}
