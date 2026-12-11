// Telemetri crash sisi-klien untuk ErrorBoundary Tablet.
const ENDPOINT = '/api/client-logs';
const DEDUPE_KEY = 'catavor_tablet_client_err_sent';

function alreadySent(fingerprint: string): boolean {
  try {
    const raw = sessionStorage.getItem(DEDUPE_KEY);
    const seen: string[] = raw ? JSON.parse(raw) : [];
    if (seen.includes(fingerprint)) return true;
    seen.push(fingerprint);
    sessionStorage.setItem(DEDUPE_KEY, JSON.stringify(seen.slice(-50)));
  } catch {
    // sessionStorage diblokir
  }
  return false;
}

export interface CrashReport {
  message: string;
  stack?: string;
  section?: string;
  component?: string;
  tags?: string[];
}

export function reportClientError(report: CrashReport): void {
  if (typeof window === 'undefined') return;

  const fingerprint = `${report.section || 'root'}::${report.message}`.slice(0, 200);
  if (alreadySent(fingerprint)) return;

  const payload = JSON.stringify({
    message: String(report.message || '').slice(0, 2000),
    stack: String(report.stack || '').slice(0, 8000),
    section: String(report.section || '').slice(0, 300),
    component: String(report.component || '').slice(0, 300),
    url: `${window.location.origin}${window.location.pathname}`.slice(0, 300),
    user_agent: String(navigator.userAgent || '').slice(0, 300),
    platform: 'tablet',
    build: String((import.meta as any)?.env?.VITE_BUILD_ID || '').slice(0, 80),
    timestamp: new Date().toISOString(),
    tags: [fingerprint, ...(Array.isArray(report.tags) ? report.tags : [])].slice(0, 5),
  });

  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([payload], { type: 'application/json' });
      if (navigator.sendBeacon(ENDPOINT, blob)) return;
    }
  } catch {
    // lanjut ke fetch
  }

  try {
    void fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // fail-silent
  }
}

export default reportClientError;
