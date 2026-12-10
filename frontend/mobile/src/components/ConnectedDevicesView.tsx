import React, { useState, useEffect, useLayoutEffect, useCallback, useRef } from 'react';
import { 
  ShieldCheck, 
  Laptop, 
  Smartphone, 
  Tablet, 
  Globe, 
  LogOut, 
  AlertTriangle, 
  CheckCircle2, 
  RefreshCw, 
  Clock, 
  MapPin, 
  Monitor
} from 'lucide-react';
import { setupModalBackInterceptor } from '../utils/navigation';
import { broadcastAuthEvent } from '../utils/authSync';
import { COOKIE_SESSION_MARKER, markClientSessionActive } from '../../../shared/auth/cookieSession';

export interface UserSessionItem {
  id: number;
  device_name: string;
  device_type: string;
  browser: string;
  os: string;
  ip_address: string;
  location?: string;
  last_active_at: string;
  created_at: string;
  is_current: boolean;
}

interface ConnectedDevicesViewProps {
  token: string;
  apiBase?: string;
  onLogoutCurrent?: () => void;
  onTokenUpdate?: (nextTok: string) => void;
  showToast?: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export const ConnectedDevicesView: React.FC<ConnectedDevicesViewProps> = ({
  token,
  apiBase = '/api',
  onLogoutCurrent,
  onTokenUpdate,
  showToast
}) => {
  const [sessions, setSessions] = useState<UserSessionItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [revokingId, setRevokingId] = useState<number | null>(null);
  const [revokingAll, setRevokingAll] = useState<boolean>(false);
  const [confirmRevokeTarget, setConfirmRevokeTarget] = useState<UserSessionItem | null>(null);
  const [confirmRevokeOthers, setConfirmRevokeOthers] = useState<boolean>(false);

  // Drag-to-dismiss gesture state for Single Device Revoke Sheet
  const [targetSheetDragY, setTargetSheetDragY] = useState(0);
  const [isTargetSheetDragging, setIsTargetSheetDragging] = useState(false);
  const targetTouchStartY = useRef(0);
  const isTargetDraggingRef = useRef(false);
  const targetDragYRef = useRef(0);
  const targetDidDragRef = useRef(false);
  const targetClosingRef = useRef(false);

  const closeTargetSheetSmooth = useCallback(() => {
    if (targetClosingRef.current) return;
    targetClosingRef.current = true;
    isTargetDraggingRef.current = false;
    setIsTargetSheetDragging(false);
    const exitY = typeof window !== 'undefined' ? Math.max(window.innerHeight, 640) : 720;
    targetDragYRef.current = exitY;
    setTargetSheetDragY(exitY);
    window.setTimeout(() => {
      setConfirmRevokeTarget(null);
      targetDragYRef.current = 0;
      setTargetSheetDragY(0);
      targetClosingRef.current = false;
    }, 240);
  }, []);

  const handleTargetDragStart = (clientY: number) => {
    if (targetClosingRef.current) return;
    targetTouchStartY.current = clientY;
    isTargetDraggingRef.current = true;
    targetDragYRef.current = 0;
    targetDidDragRef.current = false;
    setIsTargetSheetDragging(true);
  };

  const handleTargetDragMove = useCallback((clientY: number) => {
    if (!isTargetDraggingRef.current || targetClosingRef.current) return;
    const delta = clientY - targetTouchStartY.current;
    if (Math.abs(delta) > 4) {
      targetDidDragRef.current = true;
    }
    const nextY = delta >= 0 ? delta : -24 * (1 - Math.exp(delta / 80));
    targetDragYRef.current = nextY;
    setTargetSheetDragY(nextY);
  }, []);

  const handleTargetDragEnd = useCallback(() => {
    if (!isTargetDraggingRef.current) return;
    isTargetDraggingRef.current = false;
    setIsTargetSheetDragging(false);
    if (targetDragYRef.current >= 70) {
      closeTargetSheetSmooth();
    } else {
      targetDragYRef.current = 0;
      setTargetSheetDragY(0);
    }
    setTimeout(() => { targetDidDragRef.current = false; }, 0);
  }, [closeTargetSheetSmooth]);

  // Drag-to-dismiss gesture state for Others Devices Revoke Sheet
  const [othersSheetDragY, setOthersSheetDragY] = useState(0);
  const [isOthersSheetDragging, setIsOthersSheetDragging] = useState(false);
  const othersTouchStartY = useRef(0);
  const isOthersDraggingRef = useRef(false);
  const othersDragYRef = useRef(0);
  const othersDidDragRef = useRef(false);
  const othersClosingRef = useRef(false);
  const onLogoutCurrentRef = useRef(onLogoutCurrent);
  const onTokenUpdateRef = useRef(onTokenUpdate);
  const showToastRef = useRef(showToast);
  const tokenRef = useRef(token);
  useLayoutEffect(() => {
    onLogoutCurrentRef.current = onLogoutCurrent;
    onTokenUpdateRef.current = onTokenUpdate;
    showToastRef.current = showToast;
    tokenRef.current = token;
  });
  const loadedSessionKeyRef = useRef('');

  const closeOthersSheetSmooth = useCallback(() => {
    if (othersClosingRef.current) return;
    othersClosingRef.current = true;
    isOthersDraggingRef.current = false;
    setIsOthersSheetDragging(false);
    const exitY = typeof window !== 'undefined' ? Math.max(window.innerHeight, 640) : 720;
    othersDragYRef.current = exitY;
    setOthersSheetDragY(exitY);
    window.setTimeout(() => {
      setConfirmRevokeOthers(false);
      othersDragYRef.current = 0;
      setOthersSheetDragY(0);
      othersClosingRef.current = false;
    }, 240);
  }, []);

  const handleOthersDragStart = (clientY: number) => {
    if (othersClosingRef.current) return;
    othersTouchStartY.current = clientY;
    isOthersDraggingRef.current = true;
    othersDragYRef.current = 0;
    othersDidDragRef.current = false;
    setIsOthersSheetDragging(true);
  };

  const handleOthersDragMove = useCallback((clientY: number) => {
    if (!isOthersDraggingRef.current || othersClosingRef.current) return;
    const delta = clientY - othersTouchStartY.current;
    if (Math.abs(delta) > 4) {
      othersDidDragRef.current = true;
    }
    const nextY = delta >= 0 ? delta : -24 * (1 - Math.exp(delta / 80));
    othersDragYRef.current = nextY;
    setOthersSheetDragY(nextY);
  }, []);

  const handleOthersDragEnd = useCallback(() => {
    if (!isOthersDraggingRef.current) return;
    isOthersDraggingRef.current = false;
    setIsOthersSheetDragging(false);
    if (othersDragYRef.current >= 70) {
      closeOthersSheetSmooth();
    } else {
      othersDragYRef.current = 0;
      setOthersSheetDragY(0);
    }
    setTimeout(() => { othersDidDragRef.current = false; }, 0);
  }, [closeOthersSheetSmooth]);

  // Setup Back interceptor for confirmation bottom sheets / modals
  useEffect(() => {
    if (confirmRevokeTarget) {
      return setupModalBackInterceptor(() => closeTargetSheetSmooth());
    }
  }, [confirmRevokeTarget, closeTargetSheetSmooth]);

  useEffect(() => {
    if (confirmRevokeOthers) {
      return setupModalBackInterceptor(() => closeOthersSheetSmooth());
    }
  }, [confirmRevokeOthers, closeOthersSheetSmooth]);

  const authedSessionFetch = useCallback(async (path: string, init: RequestInit = {}): Promise<{ res: Response; data: any }> => {
    const res = await fetch(`${apiBase}${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(init.headers as Record<string, string> | undefined),
      }
    });

    const refreshed = res.headers.get('X-Refreshed-Token');
    if (refreshed) {
      markClientSessionActive();
      broadcastAuthEvent({ type: 'LOGIN_SUCCESS', token: COOKIE_SESSION_MARKER });
      onTokenUpdateRef.current?.(COOKIE_SESSION_MARKER);
    }

    let data: any = {};
    try {
      data = await res.json();
    } catch {}

    if (res.status === 401) {
      if (showToastRef.current) {
        showToastRef.current('info', data?.message || 'Sesi Anda telah berakhir. Silakan masuk kembali.');
      }
      onLogoutCurrentRef.current?.();
    }

    return { res, data };
  }, [apiBase]);

  const fetchSessions = useCallback(async (isRefresh = false) => {
    const activeToken = tokenRef.current;
    if (!activeToken) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const { res, data } = await authedSessionFetch('/user/sessions');
      if (res.status === 401) return;
      if (res.ok && data.success) {
        const sessionList = Array.isArray(data.data) ? data.data : (Array.isArray(data.sessions) ? data.sessions : []);
        setSessions(sessionList);
      } else {
        if (showToastRef.current) showToastRef.current('error', data.message || 'Gagal memuat sesi terhubung');
      }
    } catch {
      if (showToastRef.current) showToastRef.current('error', 'Koneksi gagal saat memuat sesi');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [authedSessionFetch]);

  useEffect(() => {
    const sessionKey = token ? 'auth' : 'anon';
    if (!token || loadedSessionKeyRef.current === sessionKey) {
      if (!token) loadedSessionKeyRef.current = 'anon';
      return;
    }
    loadedSessionKeyRef.current = sessionKey;
    void fetchSessions();
  }, [token, fetchSessions]);

  const handleRevokeSingle = async (session: UserSessionItem) => {
    setRevokingId(session.id);
    try {
      const { res, data } = await authedSessionFetch(`/user/sessions/${session.id}/revoke`, {
        method: 'POST'
      });
      if (res.status === 401) return;
      if (res.ok && data.success) {
        if ((session.is_current || data.is_current) && onLogoutCurrent) {
          onLogoutCurrent();
          return;
        }
        setSessions(prev => prev.filter(s => s.id !== session.id));
        if (showToast) showToast('success', `Sesi perangkat ${session.device_name} berhasil dicabut`);
      } else {
        if (showToast) showToast('error', data.message || 'Gagal mencabut sesi perangkat');
      }
    } catch {
      if (showToast) showToast('error', 'Terjadi kesalahan sistem saat mencabut sesi');
    } finally {
      setRevokingId(null);
      setConfirmRevokeTarget(null);
    }
  };

  const handleRevokeOthers = async () => {
    setRevokingAll(true);
    try {
      const { res, data } = await authedSessionFetch('/user/sessions/revoke-others', {
        method: 'POST'
      });
      if (res.status === 401) return;
      if (res.ok && data.success) {
        setSessions(prev => prev.filter(s => s.is_current));
        if (showToast) showToast('success', `Berhasil mengeluarkan ${data.revoked_count || 'semua'} perangkat lainnya.`);
      } else {
        if (showToast) showToast('error', data.message || 'Gagal mengeluarkan perangkat lain');
      }
    } catch {
      if (showToast) showToast('error', 'Terjadi kesalahan saat mengeluarkan perangkat');
    } finally {
      setRevokingAll(false);
      setConfirmRevokeOthers(false);
    }
  };

  const getDeviceIcon = (type: string) => {
    switch (type?.toLowerCase()) {
      case 'mobile':
      case 'phone':
        return <Smartphone size={20} />;
      case 'tablet':
        return <Tablet size={20} />;
      case 'desktop':
      case 'pc':
      case 'laptop':
        return <Laptop size={20} />;
      default:
        return <Monitor size={20} />;
    }
  };

  const formatTimeAgo = (dateStr: string) => {
    if (!dateStr) return 'Baru saja';
    try {
      const d = new Date(dateStr);
      const now = new Date();
      const diffSec = Math.floor((now.getTime() - d.getTime()) / 1000);
      if (diffSec < 60) return 'Aktif beberapa detik lalu';
      if (diffSec < 3600) return `Aktif ${Math.floor(diffSec / 60)} menit lalu`;
      if (diffSec < 86400) return `Aktif ${Math.floor(diffSec / 3600)} jam lalu`;
      return `Aktif ${Math.floor(diffSec / 86400)} hari lalu`;
    } catch {
      return dateStr;
    }
  };

  const currentSession = sessions.find(s => s.is_current);
  const otherSessions = sessions.filter(s => !s.is_current);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }} className="animate-fade-in">
      {/* Header Banner */}
      <div className="glass-panel" style={{
        padding: '1rem',
        borderRadius: '0.85rem',
        border: '1px solid var(--border-light)',
        background: 'linear-gradient(135deg, var(--primary-glow) 0%, var(--card-bg-gradient, rgba(255, 255, 255, 0.02)) 100%)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.65rem', fontWeight: 900, padding: '0.15rem 0.5rem', borderRadius: '4px', backgroundColor: 'var(--primary-glow)', color: 'var(--primary-strong, var(--primary))' }}>
              KEAMANAN AKUN
            </span>
          </div>
          <button
            type="button"
            onClick={() => fetchSessions(true)}
            disabled={refreshing || loading}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--primary-strong, var(--primary))',
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.75rem',
              fontWeight: 700,
              cursor: 'pointer',
              minHeight: '45px',
              padding: '0 0.45rem'
            }}
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            Muat Ulang
          </button>
        </div>
        <h3 style={{ fontSize: '1rem', fontWeight: 800, margin: '0.4rem 0 0 0', color: 'var(--text-primary)' }}>
          Perangkat Terhubung &amp; Sesi Aktif
        </h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.72rem', margin: '0.25rem 0 0 0', lineHeight: 1.45 }}>
          Lacak perangkat yang login ke akun Anda. Jika ada perangkat mencurigakan, segera cabut izin aksesnya.
        </p>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>
          <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 0.5rem auto', color: 'var(--primary)' }} />
          Memeriksa sesi login aktif...
        </div>
      ) : (
        <>
          {/* Current Device Card */}
          {currentSession && (
            <div className="glass-panel" style={{
              padding: '1rem',
              borderRadius: '0.85rem',
              border: '1.5px solid var(--primary)',
              background: 'linear-gradient(135deg, var(--primary-glow) 0%, var(--card-bg-gradient, rgba(255, 255, 255, 0.02)) 100%)',
              boxShadow: '0 4px 16px var(--primary-glow)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
                <span style={{
                  fontSize: '0.65rem',
                  fontWeight: 800,
                  padding: '2px 8px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--primary)',
                  color: 'var(--on-primary, #ffffff)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem'
                }}>
                  <CheckCircle2 size={11} /> Perangkat Saat Ini
                </span>
                <span style={{ fontSize: '0.7rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--primary-strong, var(--primary))', display: 'inline-block' }} />
                  Sedang Aktif
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--primary-glow)',
                  color: 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  {getDeviceIcon(currentSession.device_type)}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h4 style={{ margin: '0 0 0.15rem 0', fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    {currentSession.device_name || 'Perangkat Ini'}
                  </h4>
                  <p style={{ margin: '0 0 0.35rem 0', fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                    {currentSession.browser || 'Browser'} • {currentSession.os || 'OS'}
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                      <Globe size={11} /> IP: {currentSession.ip_address || '-'}
                    </span>
                    {currentSession.location && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                        <MapPin size={11} /> {currentSession.location}
                      </span>
                    )}
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                      <Clock size={11} /> {formatTimeAgo(currentSession.last_active_at)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Other Devices Section */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 0.2rem' }}>
              <h4 style={{ margin: 0, fontSize: '0.85rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                Perangkat Lain ({otherSessions.length})
              </h4>
              {otherSessions.length > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmRevokeOthers(true)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--status-danger-text, #b91c1c)',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.25rem',
                    minHeight: '45px',
                    padding: '0 0.45rem'
                  }}
                >
                  <LogOut size={13} /> Keluarkan Semua
                </button>
              )}
            </div>

            {otherSessions.length === 0 ? (
              <div className="glass-panel" style={{
                padding: '1.25rem',
                borderRadius: '0.75rem',
                border: '1px solid var(--border-light)',
                textAlign: 'center',
                color: 'var(--text-muted)',
                fontSize: '0.78rem'
              }}>
                <ShieldCheck size={28} style={{ color: 'var(--primary)', margin: '0 auto 0.4rem auto', opacity: 0.9 }} />
                <p style={{ margin: 0, fontWeight: 600 }}>Tidak ada sesi login dari perangkat lain</p>
                <span style={{ fontSize: '0.7rem' }}>Akun Anda saat ini hanya terhubung di perangkat ini saja.</span>
              </div>
            ) : (
              otherSessions.map(sess => (
                <div 
                  key={sess.id}
                  className="glass-panel"
                  style={{
                    padding: '0.9rem 1rem',
                    borderRadius: '0.75rem',
                    border: '1px solid var(--border-light)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flex: 1, minWidth: 0 }}>
                    <div style={{
                      width: '34px',
                      height: '34px',
                      borderRadius: '8px',
                      backgroundColor: 'rgba(255,255,255,0.05)',
                      color: 'var(--text-secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      {getDeviceIcon(sess.device_type)}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h5 style={{ margin: '0 0 0.1rem 0', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {sess.device_name || 'Perangkat Lain'}
                      </h5>
                      <p style={{ margin: 0, fontSize: '0.68rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {sess.browser} • {sess.os} • IP: {sess.ip_address}{sess.location ? ` • ${sess.location}` : ''}
                      </p>
                      <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.15rem' }}>
                        {formatTimeAgo(sess.last_active_at)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setConfirmRevokeTarget(sess)}
                    disabled={revokingId === sess.id}
                    style={{
                      minHeight: '45px',
                      padding: '0.5rem 0.85rem',
                      borderRadius: '0.55rem',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      backgroundColor: 'rgba(239, 68, 68, 0.08)',
                      color: 'var(--status-danger-text, #b91c1c)',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  >
                    {revokingId === sess.id ? 'Memproses...' : 'Cabut'}
                  </button>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {/* Confirmation Bottom Sheet: Single Revoke */}
      {confirmRevokeTarget && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.65)',
            backdropFilter: 'blur(4px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center'
          }}
          onMouseMove={(e) => handleTargetDragMove(e.clientY)}
          onMouseUp={handleTargetDragEnd}
          onTouchMove={(e) => { if (e.touches[0]) handleTargetDragMove(e.touches[0].clientY); }}
          onTouchEnd={handleTargetDragEnd}
          onClick={() => {
            if (targetDidDragRef.current) {
              targetDidDragRef.current = false;
              return;
            }
            closeTargetSheetSmooth();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi Cabut Akses Perangkat"
            data-bottom-sheet="true"
            style={{
              width: '100%',
              maxWidth: '480px',
              maxHeight: '90dvh',
              position: 'relative',
              overflow: 'visible',
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: 'var(--bg-surface, #1e293b)',
              borderTopLeftRadius: '1.5rem',
              borderTopRightRadius: '1.5rem',
              border: '1px solid var(--border-light)',
              transform: `translate3d(0, ${targetSheetDragY}px, 0)`,
              transition: isTargetSheetDragging ? 'none' : 'transform 0.26s cubic-bezier(0.16, 1, 0.3, 1)',
              willChange: 'transform',
              overscrollBehavior: 'contain'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div
              data-sheet-apron="true"
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: '-64px',
                height: '65px',
                backgroundColor: 'var(--bg-surface, #1e293b)',
                pointerEvents: 'none'
              }}
            />
            {/* Sheet Drag Handle + Clean Header (Standard Mobile: No X button) */}
            <div
              style={{
                flexShrink: 0,
                padding: '0.7rem 1.25rem 0.9rem',
                cursor: 'grab',
                touchAction: 'none',
                userSelect: 'none',
                WebkitUserSelect: 'none'
              }}
              onTouchStart={(e) => handleTargetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleTargetDragMove(e.touches[0].clientY)}
              onTouchEnd={handleTargetDragEnd}
              onMouseDown={(e) => { e.preventDefault(); handleTargetDragStart(e.clientY); }}
              onMouseMove={(e) => handleTargetDragMove(e.clientY)}
              onMouseUp={handleTargetDragEnd}
            >
              <div
                style={{
                  width: '44px',
                  height: '5px',
                  borderRadius: '999px',
                  backgroundColor: 'rgba(148, 163, 184, 0.45)',
                  margin: '0 auto 0.85rem'
                }}
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <AlertTriangle size={18} style={{ color: 'var(--status-danger-text, #b91c1c)' }} />
                <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  Cabut Akses Perangkat?
                </h4>
              </div>
            </div>

            <div style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', padding: '0 1.25rem 1.15rem' }}>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
                Sesi login pada <strong>{confirmRevokeTarget.device_name}</strong> akan langsung dibatalkan. Pengguna pada perangkat tersebut harus login ulang.
              </p>
            </div>

            <div
              data-sheet-footer="true"
              style={{
                flexShrink: 0,
                display: 'flex',
                gap: '0.75rem',
                padding: '0.85rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px))',
                borderTop: '1px solid var(--border-light)'
              }}
            >
              <button
                type="button"
                onClick={closeTargetSheetSmooth}
                style={{
                  flex: 1,
                  minHeight: '46px',
                  padding: '0.75rem',
                  borderRadius: '0.65rem',
                  border: '1px solid var(--border-light)',
                  background: 'transparent',
                  color: 'var(--text-secondary)',
                  fontWeight: 700,
                  fontSize: '0.82rem'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleRevokeSingle(confirmRevokeTarget)}
                disabled={revokingId === confirmRevokeTarget.id}
                style={{
                  flex: 1,
                  minHeight: '46px',
                  padding: '0.75rem',
                  borderRadius: '0.65rem',
                  border: 'none',
                  background: '#dc2626',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: '0.82rem'
                }}
              >
                {revokingId === confirmRevokeTarget.id ? 'Mencabut...' : 'Ya, Cabut Sesi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Bottom Sheet: Revoke All Others */}
      {confirmRevokeOthers && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.65)',
            backdropFilter: 'blur(4px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center'
          }}
          onMouseMove={(e) => handleOthersDragMove(e.clientY)}
          onMouseUp={handleOthersDragEnd}
          onTouchMove={(e) => { if (e.touches[0]) handleOthersDragMove(e.touches[0].clientY); }}
          onTouchEnd={handleOthersDragEnd}
          onClick={() => {
            if (othersDidDragRef.current) {
              othersDidDragRef.current = false;
              return;
            }
            closeOthersSheetSmooth();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi Keluarkan Seluruh Perangkat Lain"
            data-bottom-sheet="true"
            style={{
              width: '100%',
              maxWidth: '480px',
              maxHeight: '90dvh',
              position: 'relative',
              overflow: 'visible',
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: 'var(--bg-surface, #1e293b)',
              borderTopLeftRadius: '1.5rem',
              borderTopRightRadius: '1.5rem',
              border: '1px solid var(--border-light)',
              transform: `translate3d(0, ${othersSheetDragY}px, 0)`,
              transition: isOthersSheetDragging ? 'none' : 'transform 0.26s cubic-bezier(0.16, 1, 0.3, 1)',
              willChange: 'transform',
              overscrollBehavior: 'contain'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div
              data-sheet-apron="true"
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: '-64px',
                height: '65px',
                backgroundColor: 'var(--bg-surface, #1e293b)',
                pointerEvents: 'none'
              }}
            />
            {/* Sheet Drag Handle + Clean Header (Standard Mobile: No X button) */}
            <div
              style={{
                flexShrink: 0,
                padding: '0.7rem 1.25rem 0.9rem',
                cursor: 'grab',
                touchAction: 'none',
                userSelect: 'none',
                WebkitUserSelect: 'none'
              }}
              onTouchStart={(e) => handleOthersDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleOthersDragMove(e.touches[0].clientY)}
              onTouchEnd={handleOthersDragEnd}
              onMouseDown={(e) => { e.preventDefault(); handleOthersDragStart(e.clientY); }}
              onMouseMove={(e) => handleOthersDragMove(e.clientY)}
              onMouseUp={handleOthersDragEnd}
            >
              <div
                style={{
                  width: '44px',
                  height: '5px',
                  borderRadius: '999px',
                  backgroundColor: 'rgba(148, 163, 184, 0.45)',
                  margin: '0 auto 0.85rem'
                }}
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <AlertTriangle size={18} style={{ color: 'var(--status-danger-text, #b91c1c)' }} />
                <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  Keluarkan Seluruh Perangkat Lain?
                </h4>
              </div>
            </div>

            <div style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', padding: '0 1.25rem 1.15rem' }}>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
                Semua {otherSessions.length} sesi perangkat lain akan langsung dicabut dan dikeluarkan dari akun Anda. Hanya perangkat saat ini yang tetap terhubung.
              </p>
            </div>

            <div
              data-sheet-footer="true"
              style={{
                flexShrink: 0,
                display: 'flex',
                gap: '0.75rem',
                padding: '0.85rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px))',
                borderTop: '1px solid var(--border-light)'
              }}
            >
              <button
                type="button"
                onClick={closeOthersSheetSmooth}
                style={{
                  flex: 1,
                  minHeight: '46px',
                  padding: '0.75rem',
                  borderRadius: '0.65rem',
                  border: '1px solid var(--border-light)',
                  background: 'transparent',
                  color: 'var(--text-secondary)',
                  fontWeight: 700,
                  fontSize: '0.82rem'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleRevokeOthers}
                disabled={revokingAll}
                style={{
                  flex: 1,
                  minHeight: '46px',
                  padding: '0.75rem',
                  borderRadius: '0.65rem',
                  border: 'none',
                  background: '#dc2626',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: '0.82rem',
                  whiteSpace: 'nowrap'
                }}
              >
                {revokingAll ? 'Mengeluarkan...' : 'Keluarkan Semua'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
