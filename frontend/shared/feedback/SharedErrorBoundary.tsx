import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, ArrowLeft, RefreshCw } from 'lucide-react';
import {
  buildErrorReferenceCode,
  formatErrorSectionTitle,
  isDynamicChunkLoadError,
  isRootErrorSection,
  resolveErrorSemanticParentPath,
  shouldPushRecoveryHistoryEntry,
  type ErrorRecoverySnapshot,
} from './errorBoundaryRecovery';

export type ErrorBoundaryFormFactor = 'mobile' | 'tablet' | 'desktop';

export interface SharedErrorBoundaryProps {
  children: ReactNode;
  formFactor: ErrorBoundaryFormFactor;
  fallback?: ReactNode;
  sectionName?: string;
  isRoot?: boolean;
  onReset?: () => void;
  onError?: (error: Error, errorInfo: ErrorInfo, errorCode: string) => void;
}

interface SharedErrorBoundaryState {
  sectionName?: string;
  hasError: boolean;
  error: Error | null;
  errorCode: string;
}

declare global {
  interface Window {
    __catavor_is_modal_popping?: boolean;
    __catavor_eb_last_recovery?: ErrorRecoverySnapshot;
  }
}

function forceUnlockDocumentScroll(): void {
  if (typeof document === 'undefined') return;
  try {
    document.body.style.overflow = '';
    document.body.style.overscrollBehavior = '';
    document.documentElement.style.overflow = '';
    document.documentElement.style.overscrollBehavior = '';
  } catch {
    // ignore
  }
}

export class SharedErrorBoundary extends Component<SharedErrorBoundaryProps, SharedErrorBoundaryState> {
  private pushedRecoveryEntry = false;
  private isProgrammaticPop = false;
  private pushTimer: number | null = null;
  private popResetTimer: number | null = null;
  private popstateBound = false;

  public state: SharedErrorBoundaryState = {
    sectionName: this.props.sectionName,
    hasError: false,
    error: null,
    errorCode: '',
  };

  public static getDerivedStateFromError(error: Error): Partial<SharedErrorBoundaryState> {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const errorCode = buildErrorReferenceCode(error, this.props.sectionName);
    this.setState({ errorCode });

    const label = this.props.sectionName || `Catavor ${this.props.formFactor}`;
    console.error(`[ErrorBoundary:${this.props.formFactor}] Caught in ${label} (${errorCode}):`, error, errorInfo);

    if (this.props.onError) {
      try {
        this.props.onError(error, errorInfo, errorCode);
      } catch {
        // telemetry must never break recovery UI
      }
    }

    forceUnlockDocumentScroll();
    this.attachPopStateListener();
    this.scheduleRecoveryHistoryGuard();
  }

  public static getDerivedStateFromProps(props: SharedErrorBoundaryProps, state: SharedErrorBoundaryState) {
    if (props.sectionName === state.sectionName) return null;
    return { sectionName: props.sectionName, hasError: false, error: null, errorCode: '' };
  }

  public componentDidUpdate(prevProps: SharedErrorBoundaryProps, prevState: SharedErrorBoundaryState) {
    if (prevState.hasError && !this.state.hasError && prevProps.sectionName !== this.props.sectionName) {
      this.clearTimers();
      this.detachPopStateListener();
      this.pushedRecoveryEntry = false;
      forceUnlockDocumentScroll();
    }
  }

  public componentWillUnmount() {
    this.clearTimers();
    this.detachPopStateListener();
    if (
      this.pushedRecoveryEntry &&
      typeof window !== 'undefined' &&
      window.history.state &&
      window.history.state.__catavor_error_recovery === true
    ) {
      try {
        window.history.replaceState(null, '', window.location.href);
      } catch {
        // ignore
      }
      this.pushedRecoveryEntry = false;
    }
  }

  private clearTimers() {
    if (this.pushTimer !== null) {
      window.clearTimeout(this.pushTimer);
      this.pushTimer = null;
    }
    if (this.popResetTimer !== null) {
      window.clearTimeout(this.popResetTimer);
      this.popResetTimer = null;
    }
  }

  private scheduleRecoveryHistoryGuard() {
    if (typeof window === 'undefined') return;
    if (this.pushTimer !== null) {
      window.clearTimeout(this.pushTimer);
      this.pushTimer = null;
    }
    // Defer slightly so any unmounting modal's cleanup history.back() settles first
    // and cannot prematurely pop our recovery entry.
    this.pushTimer = window.setTimeout(() => {
      this.pushTimer = null;
      if (!this.state.hasError) return;
      forceUnlockDocumentScroll();

      const href = window.location.href;
      const shouldPush = shouldPushRecoveryHistoryEntry(
        href,
        window.__catavor_eb_last_recovery,
        Date.now(),
      );
      if (!shouldPush) {
        this.pushedRecoveryEntry = false;
        return;
      }

      if (window.history.state && window.history.state.__catavor_error_recovery === true) {
        this.pushedRecoveryEntry = true;
        return;
      }

      try {
        window.history.pushState(
          {
            __catavor_error_recovery: true,
            section: this.props.sectionName || 'root',
            href,
            ts: Date.now(),
          },
          '',
          href,
        );
        this.pushedRecoveryEntry = true;
      } catch {
        this.pushedRecoveryEntry = false;
      }
    }, 65);
  }

  private attachPopStateListener() {
    if (typeof window === 'undefined' || this.popstateBound) return;
    window.addEventListener('popstate', this.handlePopState);
    this.popstateBound = true;
  }

  private detachPopStateListener() {
    if (typeof window === 'undefined' || !this.popstateBound) return;
    window.removeEventListener('popstate', this.handlePopState);
    this.popstateBound = false;
  }

  private handlePopState = () => {
    if (!this.state.hasError) return;

    // Ignore programmatic pops triggered either by our own Reset button or an unmounting modal's cleanup
    if (this.isProgrammaticPop || window.__catavor_is_modal_popping) {
      return;
    }

    // User pressed hardware Back, browser Back, or mobile swipe-back gesture:
    // Recover cleanly in place to the prior view instead of dumping them to '/'
    const wasChunkError = isDynamicChunkLoadError(this.state.error);
    this.clearTimers();
    this.detachPopStateListener();
    this.pushedRecoveryEntry = false;
    forceUnlockDocumentScroll();

    window.__catavor_eb_last_recovery = {
      href: window.location.href,
      at: Date.now(),
    };

    try {
      this.props.onReset?.();
    } catch {
      // ignore
    }
    this.setState({ hasError: false, error: null, errorCode: '' });

    // Browsers cache rejected ES module promises per URL; reload current route to recover chunk errors cleanly
    if (wasChunkError) {
      window.location.reload();
    }
  };

  private handleReset = () => {
    const wasChunkError = isDynamicChunkLoadError(this.state.error);
    this.clearTimers();
    this.detachPopStateListener();
    forceUnlockDocumentScroll();

    if (typeof window !== 'undefined') {
      window.__catavor_eb_last_recovery = {
        href: window.location.href,
        at: Date.now(),
      };

      if (wasChunkError) {
        if (
          this.pushedRecoveryEntry &&
          window.history.state &&
          window.history.state.__catavor_error_recovery === true
        ) {
          try {
            window.history.replaceState(null, '', window.location.href);
          } catch {
            // ignore
          }
        }
        this.pushedRecoveryEntry = false;
        window.location.reload();
        return;
      }

      if (
        this.pushedRecoveryEntry &&
        window.history.state &&
        window.history.state.__catavor_error_recovery === true
      ) {
        this.pushedRecoveryEntry = false;
        this.isProgrammaticPop = true;
        window.__catavor_is_modal_popping = true;
        try {
          window.history.back();
        } catch {
          // ignore
        }
        this.popResetTimer = window.setTimeout(() => {
          this.isProgrammaticPop = false;
          window.__catavor_is_modal_popping = false;
        }, 50);
      } else {
        this.pushedRecoveryEntry = false;
      }
    }

    try {
      this.props.onReset?.();
    } catch {
      // ignore
    }
    this.setState({ hasError: false, error: null, errorCode: '' });
  };

  private handleSmartBack = () => {
    if (typeof window === 'undefined') {
      this.handleReset();
      return;
    }

    // If we have a guarded recovery entry for the current page, stepping back pops it
    // and triggers handlePopState -> cleanly restores the current page before the failing action!
    if (
      this.pushedRecoveryEntry &&
      window.history.state &&
      window.history.state.__catavor_error_recovery === true
    ) {
      window.history.back();
      return;
    }

    // If this was a persistent crash (loop guard prevented pushing a recovery entry),
    // try true Smart Back to previous internal history or semantic parent (never hardcode '/').
    this.clearTimers();
    this.detachPopStateListener();
    this.pushedRecoveryEntry = false;
    forceUnlockDocumentScroll();

    const currentFull = `${window.location.pathname}${window.location.search}`;
    const semanticParent = resolveErrorSemanticParentPath(window.location.pathname, window.location.search);

    if (semanticParent !== currentFull) {
      try {
        window.history.replaceState(null, '', semanticParent);
      } catch {
        // ignore
      }
      try {
        this.props.onReset?.();
      } catch {
        // ignore
      }
      this.setState({ hasError: false, error: null, errorCode: '' });
      return;
    }

    if (window.history.length > 1) {
      window.history.back();
      this.setState({ hasError: false, error: null, errorCode: '' });
      return;
    }

    // Fallback: attempt clean reload of component in place
    try {
      this.props.onReset?.();
    } catch {
      // ignore
    }
    this.setState({ hasError: false, error: null, errorCode: '' });
  };

  public render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.props.fallback) {
      return this.props.fallback;
    }

    const { formFactor, sectionName, isRoot } = this.props;
    const isRootView = isRootErrorSection(sectionName, isRoot);
    const isMobile = formFactor === 'mobile';
    const isTablet = formFactor === 'tablet';
    const title = formatErrorSectionTitle(sectionName, isRoot);
    const refCode = this.state.errorCode || buildErrorReferenceCode(this.state.error, sectionName);

    return (
      <div
        data-error-boundary="true"
        data-error-boundary-scope={isRootView ? 'root' : 'section'}
        data-error-boundary-device={formFactor}
        role="alert"
        aria-live="assertive"
        style={{
          width: '100%',
          minHeight: isRootView ? '100dvh' : isMobile ? '280px' : '340px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: isMobile
            ? '1.25rem 1rem calc(1.75rem + env(safe-area-inset-bottom, 0px))'
            : isTablet
              ? '2rem 1.5rem'
              : '2.5rem 2rem',
          backgroundColor: isRootView ? 'var(--bg-deep, #f8fafc)' : 'transparent',
          color: 'var(--text-primary, #0f172a)',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: isMobile ? '410px' : isTablet ? '480px' : '500px',
            backgroundColor: 'var(--bg-card, #ffffff)',
            border: '1px solid var(--border-light, rgba(15, 23, 42, 0.12))',
            borderRadius: isMobile ? '1.25rem' : '1.15rem',
            boxShadow: '0 18px 44px rgba(15, 23, 42, 0.08), 0 2px 6px rgba(15, 23, 42, 0.04)',
            overflow: 'hidden',
            textAlign: 'center',
            boxSizing: 'border-box',
          }}
        >
          {/* Calm Enterprise Top Accent Bar */}
          <div
            aria-hidden="true"
            style={{
              height: '3px',
              width: '100%',
              backgroundColor: 'var(--status-closed-text, #dc2626)',
              opacity: 0.85,
            }}
          />

          <div
            style={{
              padding: isMobile ? '1.75rem 1.35rem 1.45rem' : '2.1rem 2rem 1.7rem',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.9rem',
            }}
          >
            {/* Vector Icon Badge */}
            <div
              aria-hidden="true"
              style={{
                width: '54px',
                height: '54px',
                borderRadius: '15px',
                backgroundColor: 'var(--status-closed-bg, rgba(220, 38, 38, 0.08))',
                border: '1px solid var(--status-closed-border, rgba(220, 38, 38, 0.2))',
                color: 'var(--status-closed-text, #dc2626)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <AlertTriangle size={24} strokeWidth={1.75} />
            </div>

            {/* Eyebrow Status Label */}
            <span
              style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: 'var(--text-muted, #64748b)',
                lineHeight: 1.2,
              }}
            >
              Pemulihan Tampilan
            </span>

            {/* Headline & Calm Explanation */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', maxWidth: '390px' }}>
              <h2
                style={{
                  margin: 0,
                  fontSize: isMobile ? '1.08rem' : '1.18rem',
                  fontWeight: 800,
                  letterSpacing: '-0.02em',
                  lineHeight: 1.3,
                  color: 'var(--text-primary, #0f172a)',
                }}
              >
                {title}
              </h2>
              <p
                style={{
                  margin: 0,
                  fontSize: isMobile ? '0.82rem' : '0.86rem',
                  lineHeight: 1.6,
                  color: 'var(--text-secondary, #475569)',
                }}
              >
                Terjadi gangguan singkat saat menampilkan bagian ini. Data dan sesi Anda tetap aman — silakan muat ulang bagian ini atau kembali ke tampilan sebelumnya.
              </p>
            </div>

            {/* Action Buttons (Mobile stacked full-width >= 46px; Tablet/Desktop intrinsic side-by-side >= 44px) */}
            <div
              style={{
                width: '100%',
                marginTop: '0.45rem',
                display: 'flex',
                flexDirection: isMobile ? 'column' : 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.65rem',
              }}
            >
              {!isMobile && (
                <button
                  type="button"
                  onClick={this.handleSmartBack}
                  data-error-boundary-back="true"
                  style={{
                    minHeight: '44px',
                    padding: '0 1.2rem',
                    borderRadius: '0.75rem',
                    border: '1px solid var(--border-light, rgba(15, 23, 42, 0.16))',
                    backgroundColor: 'var(--bg-deep, #f8fafc)',
                    color: 'var(--text-primary, #0f172a)',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.45rem',
                    whiteSpace: 'nowrap',
                    transition: 'background-color 0.16s ease, border-color 0.16s ease',
                  }}
                >
                  <ArrowLeft size={16} strokeWidth={1.9} />
                  <span>Kembali</span>
                </button>
              )}

              <button
                type="button"
                onClick={this.handleReset}
                data-error-boundary-retry="true"
                style={{
                  width: isMobile ? '100%' : 'auto',
                  minHeight: isMobile ? '46px' : '44px',
                  padding: '0 1.35rem',
                  borderRadius: '0.75rem',
                  border: '1px solid transparent',
                  backgroundColor: 'var(--primary, #0f172a)',
                  color: 'var(--on-primary, #ffffff)',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  whiteSpace: 'nowrap',
                  boxShadow: '0 6px 16px rgba(15, 23, 42, 0.12)',
                  transition: 'opacity 0.16s ease, transform 0.16s ease',
                }}
              >
                <RefreshCw size={15} strokeWidth={2} />
                <span>Muat Ulang Bagian Ini</span>
              </button>

              {isMobile && (
                <button
                  type="button"
                  onClick={this.handleSmartBack}
                  data-error-boundary-back="true"
                  style={{
                    width: '100%',
                    minHeight: '46px',
                    padding: '0 1.2rem',
                    borderRadius: '0.75rem',
                    border: '1px solid var(--border-light, rgba(15, 23, 42, 0.16))',
                    backgroundColor: 'var(--bg-deep, #f8fafc)',
                    color: 'var(--text-primary, #0f172a)',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.45rem',
                    whiteSpace: 'nowrap',
                    transition: 'background-color 0.16s ease, border-color 0.16s ease',
                  }}
                >
                  <ArrowLeft size={16} strokeWidth={1.9} />
                  <span>Kembali</span>
                </button>
              )}
            </div>
          </div>

          {/* Subtle Technical Reference Footer */}
          <div
            style={{
              padding: '0.68rem 1.25rem',
              borderTop: '1px solid var(--border-light, rgba(15, 23, 42, 0.08))',
              backgroundColor: 'var(--bg-deep, #f8fafc)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              fontSize: '0.71rem',
              color: 'var(--text-muted, #64748b)',
            }}
          >
            <span>Kode referensi:</span>
            <code
              style={{
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                fontWeight: 700,
                color: 'var(--text-secondary, #475569)',
              }}
            >
              {refCode}
            </code>
          </div>
        </div>
      </div>
    );
  }
}
