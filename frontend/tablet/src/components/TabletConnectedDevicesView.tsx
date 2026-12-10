import React, { useState, useEffect, useLayoutEffect, useCallback, useRef } from 'react';
import {
  ShieldCheck,
  Laptop,
  Smartphone,
  Tablet,
  Globe,
  LogOut,
  AlertTriangle,
  RefreshCw,
  Clock,
  MapPin,
  Monitor,
  CheckCircle2
} from 'lucide-react';
import { useModalBackHandler } from '../utils/navigation';
import { createAuthFetch } from '../utils/auth';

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

export interface TabletConnectedDevicesViewProps {
  token: string;
  showToast: (msg: string, type?: 'success' | 'error') => void;
  onLogoutCurrent?: () => void;
  onLogout?: () => void;
  onUnauthorized?: (msg?: string) => void;
}

export const TabletConnectedDevicesView: React.FC<TabletConnectedDevicesViewProps> = ({
  token,
  showToast,
  onLogoutCurrent,
  onLogout,
  onUnauthorized
}) => {
  const showToastRef = useRef(showToast);
  const onLogoutCurrentRef = useRef(onLogoutCurrent);
  const onLogoutRef = useRef(onLogout);
  const onUnauthorizedRef = useRef(onUnauthorized);
  const tokenRef = useRef(token);
  useLayoutEffect(() => {
    showToastRef.current = showToast;
    onLogoutCurrentRef.current = onLogoutCurrent;
    onLogoutRef.current = onLogout;
    onUnauthorizedRef.current = onUnauthorized;
    tokenRef.current = token;
  });
  const loadedSessionKeyRef = useRef('');
  // Centralized authenticated fetch with automatic 401/403 session eviction
  const fetch = useCallback((input: RequestInfo | URL, init?: RequestInit) => {
    return createAuthFetch({
      getToken: () => tokenRef.current,
      onUnauthorized: (msg) => {
        if (onUnauthorizedRef.current) {
          onUnauthorizedRef.current(msg);
        } else if (onLogoutCurrentRef.current) {
          onLogoutCurrentRef.current();
        } else if (onLogoutRef.current) {
          onLogoutRef.current();
        }
      }
    })(input, init);
  }, []);
  const [sessions, setSessions] = useState<UserSessionItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [revokingId, setRevokingId] = useState<number | null>(null);
  const [revokingAll, setRevokingAll] = useState<boolean>(false);
  const [confirmRevokeTarget, setConfirmRevokeTarget] = useState<UserSessionItem | null>(null);
  const [confirmRevokeOthers, setConfirmRevokeOthers] = useState<boolean>(false);

  // Modal Back Interceptors
  useModalBackHandler({
    isOpen: confirmRevokeTarget !== null,
    onClose: () => setConfirmRevokeTarget(null),
    modalId: 'confirm_revoke_single'
  });

  useModalBackHandler({
    isOpen: confirmRevokeOthers,
    onClose: () => setConfirmRevokeOthers(false),
    modalId: 'confirm_revoke_all'
  });

  const fetchSessions = useCallback(async (isSilent = false) => {
    const activeToken = tokenRef.current;
    if (!activeToken) return;
    if (!isSilent) setLoading(true);
    else setRefreshing(true);

    try {
      const res = await fetch('/api/user/sessions', {
        headers: {
          'Accept': 'application/json'
        }
      });
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.data)) {
        setSessions(data.data);
      } else {
        if (!isSilent) showToastRef.current(data.message || 'Gagal memuat daftar sesi perangkat', 'error');
      }
    } catch {
      if (!isSilent) showToastRef.current('Terjadi kesalahan jaringan saat memuat sesi', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [fetch]);

  useEffect(() => {
    const sessionKey = token ? 'auth' : 'anon';
    if (!token || loadedSessionKeyRef.current === sessionKey) {
      if (!token) loadedSessionKeyRef.current = 'anon';
      return;
    }
    loadedSessionKeyRef.current = sessionKey;
    void fetchSessions();
  }, [token, fetchSessions]);

  const handleRevokeSingle = async () => {
    const targetSession = confirmRevokeTarget;
    if (!targetSession || !token) return;
    setRevokingId(targetSession.id);
    try {
      const res = await fetch(`/api/user/sessions/${targetSession.id}/revoke`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast('Sesi perangkat berhasil dicabut.');
        if ((targetSession.is_current || data.is_current) && onLogoutCurrent) {
          onLogoutCurrent();
        } else {
          setSessions(prev => prev.filter(s => s.id !== targetSession.id));
        }
      } else {
        showToast(data.message || 'Gagal mencabut sesi perangkat', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server saat mencabut sesi', 'error');
    } finally {
      setRevokingId(null);
      setConfirmRevokeTarget(null);
    }
  };

  const handleRevokeOthers = async () => {
    if (!token) return;
    setRevokingAll(true);
    try {
      const res = await fetch('/api/user/sessions/revoke-others', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast('Seluruh sesi perangkat lain berhasil dicabut.');
        setSessions(prev => prev.filter(s => s.is_current));
      } else {
        showToast(data.message || 'Gagal mencabut sesi lain', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server', 'error');
    } finally {
      setRevokingAll(false);
      setConfirmRevokeOthers(false);
    }
  };

  const getDeviceIcon = (deviceType: string) => {
    const type = deviceType.toLowerCase();
    if (type.includes('mobile') || type.includes('phone') || type.includes('android') || type.includes('ios')) {
      return Smartphone;
    }
    if (type.includes('tablet') || type.includes('ipad')) {
      return Tablet;
    }
    if (type.includes('desktop') || type.includes('pc') || type.includes('mac') || type.includes('windows')) {
      return Monitor;
    }
    return Laptop;
  };

  const formatDateTime = (dateStr: string) => {
    if (!dateStr) return '-';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return dateStr;
    }
  };

  const currentSession = sessions.find(s => s.is_current);
  const otherSessions = sessions.filter(s => !s.is_current);

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', width: '100%', boxSizing: 'border-box' }}>
      {loading && sessions.length === 0 ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          <RefreshCw size={28} className="animate-spin" style={{ margin: '0 auto 0.75rem auto', color: 'var(--primary)' }} />
          <p style={{ fontSize: '0.88rem', margin: 0 }}>Memuat daftar perangkat terhubung...</p>
        </div>
      ) : (
        <>
          {/* Section 1: Sesi Saat Ini (Perangkat Ini) */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Monitor size={15} style={{ color: 'var(--primary)' }} />
                <span>Sesi Saat Ini (Perangkat Ini)</span>
              </div>
              <button
                type="button"
                onClick={() => fetchSessions(true)}
                disabled={loading || refreshing}
                className="btn-secondary"
                style={{ minHeight: '44px', padding: '0.45rem 0.95rem', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.45rem', borderRadius: '0.55rem' }}
                title="Segarkan daftar perangkat"
              >
                <RefreshCw size={13} className={(loading || refreshing) ? 'animate-spin' : ''} />
                <span>{(loading || refreshing) ? 'Menyinkronkan...' : 'Perbarui Sesi'}</span>
              </button>
            </div>

            {currentSession ? (
              <div
                className="glass-panel"
                style={{
                  padding: '1.25rem 1.5rem',
                  borderRadius: '1rem',
                  border: '1.5px solid var(--primary)',
                  background: 'linear-gradient(135deg, var(--primary-glow) 0%, var(--card-bg-gradient, var(--bg-card)) 100%)',
                  boxShadow: '0 8px 24px var(--primary-glow)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '1rem'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  {(() => {
                    const DevIcon = getDeviceIcon(currentSession.device_type || currentSession.device_name || '');
                    return (
                      <div style={{
                        width: '48px',
                        height: '48px',
                        borderRadius: '12px',
                        background: 'var(--primary-glow)',
                        border: '1.5px solid var(--primary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--primary)',
                        flexShrink: 0
                      }}>
                        <DevIcon size={24} />
                      </div>
                    );
                  })()}
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                        {currentSession.device_name || `${currentSession.browser || 'Browser'} di ${currentSession.os || 'Perangkat'}`}
                      </span>
                      <span style={{
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        color: 'var(--primary-strong, var(--primary))',
                        background: 'var(--primary-glow)',
                        padding: '0.18rem 0.6rem',
                        borderRadius: '999px',
                        border: '1px solid var(--primary)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        letterSpacing: '0.02em'
                      }}>
                        <span style={{
                          width: '7px',
                          height: '7px',
                          borderRadius: '50%',
                          background: 'var(--primary)',
                          boxShadow: '0 0 8px var(--primary)',
                          display: 'inline-block'
                        }} />
                        Aktif Sekarang &bull; Perangkat Ini
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginTop: '0.35rem', fontSize: '0.78rem', color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <Globe size={13} style={{ color: 'var(--primary)' }} />
                        Alamat IP: <strong style={{ color: 'var(--text-primary)' }}>{currentSession.ip_address || 'Lokal'}</strong>
                      </span>
                      {currentSession.location && (
                        <>
                          <span>&bull;</span>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <MapPin size={13} />
                            {currentSession.location}
                          </span>
                        </>
                      )}
                      <span>&bull;</span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <Clock size={13} />
                        Login: {formatDateTime(currentSession.created_at || currentSession.last_active_at)}
                      </span>
                    </div>
                  </div>
                </div>

                <div style={{
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  color: 'var(--primary-strong, var(--primary))',
                  background: 'var(--primary-glow)',
                  padding: '0.45rem 0.85rem',
                  borderRadius: '0.65rem',
                  border: '1px solid var(--primary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  boxShadow: '0 2px 8px var(--primary-glow)'
                }}>
                  <ShieldCheck size={14} style={{ color: 'var(--primary)' }} />
                  <span>Perangkat Terverifikasi</span>
                </div>
              </div>
            ) : (
              <div className="glass-panel" style={{ padding: '1.25rem', borderRadius: '0.85rem', color: 'var(--text-secondary)', fontSize: '0.82rem', border: '1px solid var(--border-light)' }}>
                Sesi saat ini sedang aktif secara lokal.
              </div>
            )}
          </div>

          {/* Section 2: Perangkat Lain yang Terhubung */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Globe size={15} style={{ color: 'var(--primary)' }} />
                <span>Perangkat Lain yang Terhubung ({otherSessions.length})</span>
              </div>

              {otherSessions.length > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmRevokeOthers(true)}
                  disabled={revokingAll}
                  style={{
                    minHeight: '44px',
                    background: 'rgba(239, 68, 68, 0.12)',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    color: 'var(--status-danger-text, #b91c1c)',
                    padding: '0.45rem 0.95rem',
                    borderRadius: '0.5rem',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <LogOut size={13} />
                  <span>{revokingAll ? 'Memproses...' : 'Keluarkan dari Semua Perangkat Lain'}</span>
                </button>
              )}
            </div>

            {otherSessions.length === 0 ? (
              <div
                className="glass-panel"
                style={{
                  padding: '2.5rem 1.5rem',
                  borderRadius: '1rem',
                  border: '1px dashed var(--border-light)',
                  textAlign: 'center',
                  color: 'var(--text-muted)'
                }}
              >
                <div style={{ width: '42px', height: '42px', borderRadius: '50%', background: 'rgba(255,255,255,0.04)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 0.75rem auto' }}>
                  <CheckCircle2 size={22} style={{ color: '#10b981' }} />
                </div>
                <h4 style={{ margin: '0 0 0.25rem 0', fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Tidak Ada Sesi Lain yang Aktif
                </h4>
                <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)', maxWidth: '420px', marginInline: 'auto' }}>
                  Akun Anda saat ini hanya terhubung dan aktif pada browser/perangkat ini. Tidak ada riwayat login terbuka di tempat lain.
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {otherSessions.map(session => {
                  const DevIcon = getDeviceIcon(session.device_type || session.device_name || '');
                  const isRevokingThis = revokingId === session.id;
                  return (
                    <div
                      key={session.id}
                      className="glass-panel"
                      style={{
                        padding: '1.15rem 1.25rem',
                        borderRadius: '0.85rem',
                        border: '1px solid var(--border-light)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.85rem',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                        <div style={{
                          width: '42px',
                          height: '42px',
                          borderRadius: '10px',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: 'var(--text-secondary)',
                          flexShrink: 0
                        }}>
                          <DevIcon size={20} />
                        </div>
                        <div>
                          <div style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.2rem' }}>
                            {session.device_name || `${session.browser || 'Browser'} di ${session.os || 'Perangkat'}`}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.78rem', color: 'var(--text-muted)', flexWrap: 'wrap' }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                              <Globe size={12} />
                              IP: {session.ip_address || 'Lokal'}
                            </span>
                            {session.location && (
                              <>
                                <span>&bull;</span>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                  <MapPin size={12} />
                                  {session.location}
                                </span>
                              </>
                            )}
                            <span>&bull;</span>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                              <Clock size={12} />
                              Aktif: {formatDateTime(session.last_active_at)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setConfirmRevokeTarget(session)}
                        disabled={isRevokingThis}
                        style={{
                          minHeight: '44px',
                          padding: '0.45rem 0.95rem',
                          borderRadius: '0.5rem',
                          border: '1px solid rgba(239, 68, 68, 0.3)',
                          backgroundColor: 'rgba(239, 68, 68, 0.08)',
                          color: 'var(--status-danger-text, #b91c1c)',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          cursor: isRevokingThis ? 'not-allowed' : 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <LogOut size={14} />
                        <span>{isRevokingThis ? 'Mencabut...' : 'Cabut Akses'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {/* Confirmation Modal: Revoke Single Session */}
      {confirmRevokeTarget && (
        <div
          onClick={() => {
            if (revokingId === null) setConfirmRevokeTarget(null);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.7)',
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem'
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="tablet-revoke-single-title"
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1rem',
              border: '1px solid var(--border-light)',
              padding: '1.5rem',
              maxWidth: '440px',
              width: '100%',
              boxShadow: 'var(--shadow-premium)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                color: 'var(--status-danger-text, #b91c1c)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <AlertTriangle size={20} />
              </div>
              <h4 id="tablet-revoke-single-title" style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0 }}>
                Cabut Sesi Perangkat?
              </h4>
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.5, margin: '0 0 1.25rem 0' }}>
              Perangkat <strong>{confirmRevokeTarget.device_name || confirmRevokeTarget.browser}</strong> akan dikeluarkan secara otomatis dan memerlukan login ulang untuk melanjutkan akses.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={() => setConfirmRevokeTarget(null)}
                style={{
                  minHeight: '44px',
                  padding: '0.5rem 1rem',
                  borderRadius: '0.5rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'transparent',
                  color: 'var(--text-secondary)',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={revokingId !== null}
                onClick={handleRevokeSingle}
                style={{
                  minHeight: '44px',
                  padding: '0.5rem 1.25rem',
                  borderRadius: '0.5rem',
                  border: 'none',
                  backgroundColor: '#dc2626',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: revokingId !== null ? 'not-allowed' : 'pointer'
                }}
              >
                {revokingId !== null ? 'Mencabut...' : 'Ya, Cabut Sesi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Revoke All Other Sessions */}
      {confirmRevokeOthers && (
        <div
          onClick={() => {
            if (!revokingAll) setConfirmRevokeOthers(false);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.7)',
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem'
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="tablet-revoke-others-title"
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1rem',
              border: '1px solid var(--border-light)',
              padding: '1.5rem',
              maxWidth: '440px',
              width: '100%',
              boxShadow: 'var(--shadow-premium)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                color: 'var(--status-danger-text, #b91c1c)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <LogOut size={20} />
              </div>
              <h4 id="tablet-revoke-others-title" style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0 }}>
                Cabut Seluruh Sesi Lain?
              </h4>
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.5, margin: '0 0 1.25rem 0' }}>
              Tindakan ini akan mengeluarkan <strong>{otherSessions.length} perangkat lain</strong> secara seketika. Hanya sesi pada browser saat ini yang akan tetap aktif.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={() => setConfirmRevokeOthers(false)}
                style={{
                  minHeight: '44px',
                  padding: '0.5rem 1rem',
                  borderRadius: '0.5rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'transparent',
                  color: 'var(--text-secondary)',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={revokingAll}
                onClick={handleRevokeOthers}
                style={{
                  minHeight: '44px',
                  padding: '0.5rem 1.25rem',
                  borderRadius: '0.5rem',
                  border: 'none',
                  backgroundColor: '#dc2626',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: revokingAll ? 'not-allowed' : 'pointer'
                }}
              >
                {revokingAll ? 'Mencabut Semua...' : 'Ya, Cabut Semua'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
