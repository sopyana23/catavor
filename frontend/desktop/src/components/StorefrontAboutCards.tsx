import React, { useMemo, useState } from 'react';
import { AlertCircle, Calendar, ChevronDown, ChevronRight, Clock, ExternalLink, Globe, MessageCircle } from 'lucide-react';
import { checkUrlSecurity } from '../utils/urlSecurity';
import {
  INDO_DAYS_LIST,
  formatPhoneNumber,
  parseOperationalHours,
  parseWAContacts,
  renderSocialIcon,
  type DaySchedule,
  type OperationalHoursData
} from '../constants/catalogDomainConstants';

export function OfficialWebsiteCard({
  url,
  onSafeRedirect,
}: {
  url?: string | null;
  onSafeRedirect?: (rawUrl?: string, e?: React.MouseEvent) => void;
}) {
  if (!url || !url.trim()) return null;

  const formattedUrl = url.trim().startsWith('http://') || url.trim().startsWith('https://') 
    ? url.trim() 
    : `https://${url.trim()}`;

  const displayDomain = url.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  const isLongDomain = displayDomain.length > 26;
  const urlSec = checkUrlSecurity(formattedUrl);
  if (!urlSec.isSafe) return null;

  return (
    <div className="catavor-about-subcard" style={{
      borderRadius: '0.85rem',
      border: '1px solid var(--border-light)',
      backgroundColor: 'var(--bg-card)',
      overflow: 'hidden',
      transition: 'all 0.25s ease',
      boxShadow: '0 6px 20px rgba(0,0,0,0.06)',
      padding: '0.85rem 1rem',
      display: 'flex',
      flexDirection: isLongDomain ? 'column' : 'row',
      alignItems: isLongDomain ? 'stretch' : 'center',
      justifyContent: 'space-between',
      flexWrap: isLongDomain ? 'nowrap' : 'wrap',
      gap: isLongDomain ? '0.6rem' : '0.75rem'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0, flex: isLongDomain ? '0 0 auto' : '1 1 115px' }}>
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center', 
          width: '32px', 
          height: '32px', 
          borderRadius: '50%', 
          backgroundColor: 'var(--primary-glow)', 
          color: 'var(--primary)', 
          flexShrink: 0, 
          border: '1px solid var(--border-light)' 
        }}>
          <Globe size={16} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.08rem', minWidth: 0, flex: 1 }}>
          <span style={{ fontSize: '0.65rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
            Website Resmi
          </span>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-primary)', fontWeight: 800, whiteSpace: 'normal', overflowWrap: 'anywhere', wordBreak: 'break-word', lineHeight: 1.35 }}>
            {displayDomain}
          </span>
        </div>
      </div>

      <a
        href={urlSec.sanitizedUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => {
          if (onSafeRedirect) {
            onSafeRedirect(urlSec.sanitizedUrl, e);
          }
        }}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.3rem',
          padding: '0.35rem 0.75rem',
          borderRadius: '0.5rem',
          fontSize: '0.72rem',
          fontWeight: 800,
          backgroundColor: 'var(--primary-glow)',
          color: 'var(--primary-strong, var(--primary))',
          border: '1px solid var(--border-light)',
          textDecoration: 'none',
          cursor: 'pointer',
          transition: 'all 0.2s ease',
          flexShrink: 0,
          marginLeft: 'auto',
          boxShadow: '0 2px 6px rgba(0,0,0,0.04)'
        }}
      >
        <span>Kunjungi</span>
        <ExternalLink size={12} />
      </a>
    </div>
  );
}

const extractSocialHandle = (url: string, platform: string, customLabel?: string): string => {
  if (customLabel && customLabel.trim() !== '') {
    return customLabel.trim();
  }
  if (!url || typeof url !== 'string' || url.trim() === '') return platform;
  
  try {
    let clean = url.trim();
    clean = clean.replace(/^https?:\/\//i, '').replace(/^www\./i, '');
    
    if (clean.includes('wa.me/') || clean.includes('whatsapp.com/')) {
      const num = clean.split('/').filter(Boolean).pop()?.split('?')[0];
      if (num) return `+${num.replace(/\D/g, '')}`;
    }
    
    const parts = clean.split('/').filter(Boolean);
    if (parts.length >= 2) {
      let handle = parts[parts.length - 1];
      handle = handle.split('?')[0].split('#')[0];
      
      if (handle) {
        if (handle.startsWith('@')) return handle;
        if (handle.length <= 64 && !/\.(?:html?|php|aspx?|jsp)$/i.test(handle)) {
          return `@${handle}`;
        }
      }
    } else if (parts.length === 1) {
      let handle = parts[0].split('?')[0].split('#')[0];
      if (handle.startsWith('@')) return handle;
    }
  } catch {
    // fallback
  }
  return platform;
};

export function SocialMediaSection({
  rawSocialLinks,
  onSafeRedirect,
  compactGrid,
  hideDivider = false,
}: {
  rawSocialLinks?: string | any[] | null;
  onSafeRedirect?: (rawUrl?: string, e?: React.MouseEvent) => void;
  compactGrid?: boolean;
  hideDivider?: boolean;
}) {
  const validLinks = useMemo(() => {
    if (!rawSocialLinks) return [];
    let parsed: any[] = [];
    if (typeof rawSocialLinks === 'string') {
      try {
        parsed = JSON.parse(rawSocialLinks);
      } catch {
        parsed = [];
      }
    } else if (Array.isArray(rawSocialLinks)) {
      parsed = rawSocialLinks;
    }
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item: any) => item && item.platform && item.url && item.url.trim() !== '');
  }, [rawSocialLinks]);

  if (validLinks.length === 0) return null;

  const isCompact = compactGrid ?? validLinks.length >= 3;

  return (
    <div style={{ marginTop: hideDivider ? '0' : '0.65rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
      {!hideDivider && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'center', margin: '0.25rem 0 0.1rem 0' }}>
          <span style={{ height: '1px', flex: 1, backgroundColor: 'var(--border-light)' }}></span>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Saluran Media Sosial Resmi</span>
          <span style={{ height: '1px', flex: 1, backgroundColor: 'var(--border-light)' }}></span>
        </div>
      )}

      <div
        className={`catavor-social-grid${isCompact ? ' catavor-social-grid--compact' : ''}`}
        data-social-count={validLinks.length}
      >
        {validLinks.map((link: any, idx: number) => {
          const handle = extractSocialHandle(link.url, link.platform, link.label);
          const hasHandle = handle && handle !== link.platform;
          const rawUrl = String(link.url || '').trim();
          const candidateUrl = (rawUrl.startsWith('http://') || rawUrl.startsWith('https://') || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawUrl))
            ? rawUrl
            : `https://${rawUrl}`;
          const urlSec = checkUrlSecurity(candidateUrl);
          if (!urlSec.isSafe) {
            return null;
          }

          if (isCompact) {
            return (
              <a
                key={idx}
                href={urlSec.sanitizedUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  if (onSafeRedirect) {
                    onSafeRedirect(urlSec.sanitizedUrl, e);
                  }
                }}
                className="catavor-social-tile"
                title={`${link.platform}${hasHandle ? ` — ${handle}` : ''}`}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0, flex: 1 }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '34px',
                    height: '34px',
                    borderRadius: '50%',
                    backgroundColor: 'var(--primary-glow)',
                    color: 'var(--primary)',
                    border: '1px solid var(--border-light)',
                    flexShrink: 0,
                  }}>
                    {renderSocialIcon(link.platform, 16, 'var(--primary)')}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.25, whiteSpace: 'normal', overflowWrap: 'break-word' }}>
                      {link.platform}
                    </span>
                    <span style={{
                      fontSize: '0.73rem',
                      color: hasHandle ? 'var(--primary-strong, var(--primary))' : 'var(--text-secondary)',
                      fontWeight: hasHandle ? 600 : 500,
                      whiteSpace: 'normal',
                      overflowWrap: 'anywhere',
                      wordBreak: 'break-word',
                      lineHeight: 1.32,
                      marginTop: '0.08rem',
                    }}>
                      {hasHandle ? handle : 'Profil Resmi'}
                    </span>
                  </div>
                </div>
                <ExternalLink size={13} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
              </a>
            );
          }

          return (
            <a
              key={idx}
              href={urlSec.isSafe ? urlSec.sanitizedUrl : '#'}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                if (onSafeRedirect) {
                  onSafeRedirect(urlSec.sanitizedUrl, e);
                } else if (!urlSec.isSafe) {
                  e.preventDefault();
                }
              }}
              className="glass-panel"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                padding: '0.75rem 1rem',
                borderRadius: '0.75rem',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-light)',
                textDecoration: 'none',
                transition: 'all 0.2s ease',
                gap: '0.75rem',
                boxShadow: '0 2px 8px rgba(0,0,0,0.03)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0, flex: '1 1 180px' }}>
                <div style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center', 
                  width: '38px', 
                  height: '38px', 
                  borderRadius: '50%', 
                  backgroundColor: 'var(--primary-glow)', 
                  color: 'var(--primary)', 
                  border: '1px solid var(--border-light)',
                  flexShrink: 0
                }}>
                  {renderSocialIcon(link.platform, 18, 'var(--primary)')}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
                  <span style={{ fontSize: '0.86rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.3, whiteSpace: 'normal', overflowWrap: 'break-word' }}>
                    {link.platform}
                  </span>
                  <span style={{ 
                    fontSize: '0.75rem', 
                    color: hasHandle ? 'var(--primary-strong, var(--primary))' : 'var(--text-secondary)', 
                    fontWeight: hasHandle ? 700 : 500,
                    whiteSpace: 'normal',
                    overflowWrap: 'anywhere',
                    wordBreak: 'break-word',
                    lineHeight: 1.35,
                    marginTop: '0.1rem' 
                  }}>
                    {hasHandle ? handle : 'Kunjungi Profil Resmi'}
                  </span>
                </div>
              </div>
              
              <div style={{ 
                display: 'inline-flex', 
                alignItems: 'center', 
                gap: '0.35rem', 
                fontSize: '0.75rem', 
                fontWeight: 700, 
                color: 'var(--primary-strong, var(--primary))',
                backgroundColor: 'var(--primary-glow)',
                padding: '0.35rem 0.75rem',
                borderRadius: '0.5rem',
                border: '1px solid var(--border-light)',
                flexShrink: 0,
                marginLeft: 'auto'
              }}>
                <span>Buka</span>
                <ExternalLink size={12} />
              </div>
            </a>
          );
        })}
      </div>
    </div>
  );
}

export function WhatsAppContactsCard({ rawWhatsappNumber, onTrackClick }: { rawWhatsappNumber: string | null | undefined; onTrackClick?: () => void }) {
  const contacts = useMemo(() => parseWAContacts(rawWhatsappNumber), [rawWhatsappNumber]);

  if (contacts.length === 0) return null;

  if (contacts.length === 1) {
    const c = contacts[0];
    const cleanNum = c.number.replace(/\D/g, '');
    return (
      <a 
        href={`https://wa.me/${cleanNum}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => onTrackClick?.()}
        className="catavor-about-subcard"
        style={{ 
          display: 'flex', 
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem', 
          padding: '0.9rem 1.15rem', 
          borderRadius: '0.85rem', 
          border: '1px solid var(--border-light)', 
          backgroundColor: 'var(--bg-card)', 
          textDecoration: 'none', 
          transition: 'var(--transition-smooth)',
          boxShadow: '0 4px 16px rgba(0,0,0,0.06)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '38px', height: '38px', borderRadius: '50%', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', flexShrink: 0, border: '1px solid var(--border-light)' }}>
          <MessageCircle size={20} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', flex: '1 1 160px', textAlign: 'left', minWidth: 0 }}>
          <span style={{ fontSize: '0.68rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', overflowWrap: 'break-word', lineHeight: 1.3 }}>{c.label || 'WhatsApp Official'}</span>
          <span style={{ fontSize: '0.92rem', color: 'var(--text-primary)', fontWeight: 800, overflowWrap: 'anywhere', lineHeight: 1.3 }}>
            {formatPhoneNumber(c.number)}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', backgroundColor: 'var(--primary)', color: 'var(--on-primary, #ffffff)', padding: '0.45rem 0.85rem', borderRadius: '0.55rem', fontSize: '0.78rem', fontWeight: 800, boxShadow: '0 2px 8px var(--primary-glow)', flexShrink: 0, marginLeft: 'auto' }}>
          <span>Chat</span>
          <ChevronRight size={14} />
        </div>
      </a>
    );
  }

  return (
    <div className="catavor-about-subcard" style={{ 
      borderRadius: '0.95rem', 
      border: '1px solid var(--border-light)', 
      backgroundColor: 'var(--bg-card)', 
      padding: '1.15rem',
      boxShadow: '0 6px 24px rgba(0,0,0,0.08)',
      display: 'flex',
      flexDirection: 'column',
      gap: '0.9rem'
    }}>
      {/* Executive Header */}
      <div style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: '0.85rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '50%', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', border: '1px solid var(--border-light)', flexShrink: 0 }}>
            <MessageCircle size={19} />
          </div>
          <div>
            <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.25 }}>
              Kontak WhatsApp Official
            </h4>
            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.3 }}>
              Layanan Customer Service Resmi
            </p>
          </div>
        </div>
      </div>

      {/* Contacts List Grid */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
        {contacts.map((c, idx) => {
          const cleanNum = c.number.replace(/\D/g, '');
          return (
            <a
              key={idx}
              href={`https://wa.me/${cleanNum}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onTrackClick?.()}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.7rem',
                padding: '0.75rem 0.9rem',
                borderRadius: '0.7rem',
                backgroundColor: 'var(--bg-card-hover)',
                border: '1px solid var(--border-light)',
                textDecoration: 'none',
                transition: 'all 0.2s ease',
                boxShadow: '0 2px 6px rgba(0,0,0,0.02)'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--primary)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-light)'; }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.18rem', minWidth: 0, flex: '1 1 160px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.4rem' }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--primary)', boxShadow: '0 0 6px var(--primary)', flexShrink: 0, marginTop: '0.32rem' }} />
                  <span style={{ fontSize: '0.72rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.03em', overflowWrap: 'break-word', lineHeight: 1.3 }}>
                    {c.label || `CS ${idx + 1}`}
                  </span>
                </div>
                <span style={{ fontSize: '0.88rem', color: 'var(--text-primary)', fontWeight: 800, overflowWrap: 'anywhere', lineHeight: 1.3 }}>
                  {formatPhoneNumber(c.number)}
                </span>
              </div>

              <div style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '0.3rem', 
                backgroundColor: 'var(--primary)', 
                color: 'var(--on-primary, #ffffff)', 
                padding: '0.4rem 0.8rem', 
                borderRadius: '0.55rem', 
                fontSize: '0.78rem', 
                fontWeight: 800, 
                boxShadow: '0 2px 8px var(--primary-glow)',
                flexShrink: 0,
                marginLeft: 'auto'
              }}>
                <span>Chat</span>
                <ChevronRight size={13} />
              </div>
            </a>
          );
        })}
      </div>
    </div>
  );
}

function getOperationalStatus(data: OperationalHoursData) {
  const now = new Date();
  const dayMap = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const todayName = dayMap[now.getDay()];
  const currentMin = now.getHours() * 60 + now.getMinutes();

  let todaySched: DaySchedule = { open: '08:00', close: '21:00', status: 'open' };

  if (data.days && data.days[todayName]) {
    todaySched = data.days[todayName];
  } else if (data.mode === 'everyday') {
    todaySched = data.everyday || { open: '08:00', close: '21:00', status: 'open' };
  } else if (data.mode === 'weekdays_weekends') {
    const isWeekend = todayName === 'Sabtu' || todayName === 'Minggu';
    todaySched = isWeekend ? (data.weekends || { open: '09:00', close: '22:00', status: 'open' }) : (data.weekdays || { open: '08:00', close: '21:00', status: 'open' });
  } else {
    todaySched = data.everyday || { open: '08:00', close: '21:00', status: 'open' };
  }

  const isClosed = todaySched.status === 'closed';
  const summaryText = isClosed
    ? `Hari ini (${todayName}): Tutup`
    : `Hari ini (${todayName}): ${todaySched.open} - ${todaySched.close} ${data.timezone || 'WIB'}`;

  if (isClosed) {
    return {
      status: 'closed',
      badgeText: 'Tutup',
      badgeColor: 'var(--status-closed-text, #991b1b)',
      badgeBg: 'var(--status-closed-bg, rgba(220, 38, 38, 0.10))',
      badgeBorder: 'var(--status-closed-border, rgba(220, 38, 38, 0.28))',
      summaryText,
      todayScheduleText: `Hari ini (${todayName}): Tutup`,
      todayName
    };
  }

  const [openH, openM] = (todaySched.open || '08:00').split(':').map(Number);
  const [closeH, closeM] = (todaySched.close || '21:00').split(':').map(Number);

  const openMin = (openH || 0) * 60 + (openM || 0);
  const closeMin = (closeH || 0) * 60 + (closeM || 0);

  if (currentMin >= openMin && currentMin < closeMin) {
    return {
      status: 'open',
      badgeText: 'Buka Sekarang',
      badgeColor: 'var(--status-open-text, #065f46)',
      badgeBg: 'var(--status-open-bg, rgba(16, 185, 129, 0.12))',
      badgeBorder: 'var(--status-open-border, rgba(5, 150, 105, 0.28))',
      summaryText,
      todayScheduleText: `Hari ini (${todayName}): ${todaySched.open} - ${todaySched.close} ${data.timezone || 'WIB'}`,
      todayName
    };
  } else {
    return {
      status: 'closed',
      badgeText: 'Tutup',
      badgeColor: 'var(--status-closed-text, #991b1b)',
      badgeBg: 'var(--status-closed-bg, rgba(220, 38, 38, 0.10))',
      badgeBorder: 'var(--status-closed-border, rgba(220, 38, 38, 0.28))',
      summaryText,
      todayScheduleText: `Hari ini (${todayName}): ${todaySched.open} - ${todaySched.close} ${data.timezone || 'WIB'}`,
      todayName
    };
  }
}

export function OperationalHoursCard({ rawHours }: { rawHours?: string }) {
  const [expanded, setExpanded] = useState(false);
  const data = useMemo(() => parseOperationalHours(rawHours), [rawHours]);
  const statusInfo = useMemo(() => getOperationalStatus(data), [data]);

  const getDaySchedule = (dayName: string): DaySchedule => {
    if (data.mode === 'everyday') return data.everyday || { open: '08:00', close: '21:00', status: 'open' };
    if (data.mode === 'weekdays_weekends') {
      const isWk = dayName === 'Sabtu' || dayName === 'Minggu';
      return isWk ? (data.weekends || { open: '09:00', close: '22:00', status: 'open' }) : (data.weekdays || { open: '08:00', close: '21:00', status: 'open' });
    }
    if (data.mode === 'custom' && data.days && data.days[dayName]) {
      return data.days[dayName];
    }
    return data.everyday || { open: '08:00', close: '21:00', status: 'open' };
  };

  return (
    <div className="catavor-about-subcard" style={{ 
      borderRadius: '0.95rem', 
      border: '1px solid var(--border-light)', 
      backgroundColor: 'var(--bg-card)', 
      overflow: 'hidden', 
      transition: 'all 0.25s ease', 
      boxShadow: '0 6px 20px rgba(0,0,0,0.06)',
      display: 'flex',
      flexDirection: 'column'
    }}>
      {/* Top Banner */}
      <div 
        onClick={() => setExpanded(!expanded)}
        style={{ 
          padding: '1.1rem 1.15rem', 
          cursor: 'pointer', 
          userSelect: 'none',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.85rem',
          backgroundColor: expanded ? 'var(--bg-card-hover)' : 'transparent',
          transition: 'background-color 0.2s ease'
        }}
      >
        {/* Header Row: Icon + Title + Status Badge Pinned Top Right */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.65rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0, flex: '1 1 150px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '50%', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', flexShrink: 0, border: '1px solid var(--border-light)' }}>
              <Clock size={19} />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.25 }}>
                Jam Operasional
              </h4>
            </div>
          </div>

          <span style={{ 
            fontSize: '0.72rem', 
            fontWeight: 800, 
            padding: '0.28rem 0.7rem', 
            borderRadius: '20px', 
            backgroundColor: statusInfo.badgeBg, 
            color: statusInfo.badgeColor, 
            border: `1px solid ${statusInfo.badgeBorder}`, 
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            whiteSpace: 'nowrap',
            flexShrink: 0,
            marginLeft: 'auto',
            boxShadow: '0 2px 6px rgba(0,0,0,0.04)'
          }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: statusInfo.badgeColor, display: 'inline-block', flexShrink: 0, boxShadow: `0 0 6px ${statusInfo.badgeColor}` }} />
            {statusInfo.badgeText}
          </span>
        </div>

        {/* Schedule Info Box */}
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
          padding: '0.75rem 0.95rem',
          borderRadius: '0.65rem',
          backgroundColor: 'var(--bg-card-hover)',
          border: '1px solid var(--border-light)'
        }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', minWidth: 0, flex: '1 1 115px' }}>
            <span style={{ fontSize: '0.68rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
              Hari Ini ({statusInfo.todayName})
            </span>
            <span style={{ fontSize: '0.88rem', color: 'var(--text-primary)', fontWeight: 800, overflowWrap: 'break-word', lineHeight: 1.3 }}>
              {statusInfo.todayScheduleText.split(': ')[1] || statusInfo.todayScheduleText}
            </span>
          </div>

          <button
            type="button"
            aria-expanded={expanded}
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(!expanded);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.35rem',
              padding: '0.4rem 0.85rem',
              borderRadius: '0.55rem',
              fontSize: '0.75rem',
              fontWeight: 800,
              backgroundColor: expanded ? 'var(--primary)' : 'var(--primary-glow)',
              color: expanded ? 'var(--on-primary, #ffffff)' : 'var(--primary-strong, var(--primary))',
              border: '1px solid var(--border-light)',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              flexShrink: 0,
              marginLeft: 'auto',
              boxShadow: '0 2px 6px rgba(0,0,0,0.04)'
            }}
          >
            <Calendar size={13} style={{ flexShrink: 0 }} />
            <span>{expanded ? 'Tutup' : 'Jadwal 7 Hari'}</span>
            <ChevronDown size={13} style={{ transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.25s ease', flexShrink: 0 }} />
          </button>
        </div>
      </div>

      {/* Expanded Weekly Schedule Table */}
      {expanded && (
        <div style={{ 
          padding: '0.9rem 1.15rem 1.1rem', 
          borderTop: '1px solid var(--border-light)', 
          backgroundColor: 'var(--bg-card-hover)', 
          display: 'flex', 
          flexDirection: 'column', 
          gap: '0.55rem', 
          animation: 'fadeIn 0.2s ease' 
        }}>
          <div style={{ fontSize: '0.7rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Calendar size={13} style={{ color: 'var(--primary-strong, var(--primary))', flexShrink: 0 }} />
            <span>RINCIAN JADWAL MINGGUAN ({data.timezone})</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            {INDO_DAYS_LIST.map((day) => {
              const isToday = day === statusInfo.todayName;
              const daySched = getDaySchedule(day);
              const isClosed = daySched.status === 'closed';

              return (
                <div 
                  key={day}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '0.55rem',
                    backgroundColor: isToday ? 'var(--primary-glow)' : 'var(--bg-card)',
                    border: isToday ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                    fontSize: '0.78rem',
                    boxShadow: isToday ? '0 2px 8px rgba(0,0,0,0.05)' : 'none',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    {isToday && <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--primary)' }} />}
                    <span style={{ color: isToday ? 'var(--primary-strong, var(--primary))' : 'var(--text-primary)', fontWeight: isToday ? 800 : 700 }}>
                      {day}
                    </span>
                  </div>
                  <span style={{ 
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    color: isClosed ? 'var(--status-closed-text, #991b1b)' : (isToday ? 'var(--primary-strong, var(--primary))' : 'var(--text-primary)'), 
                    fontWeight: isClosed ? 800 : (isToday ? 800 : 700),
                    fontSize: isClosed ? '0.74rem' : '0.78rem',
                    backgroundColor: isClosed ? 'var(--status-closed-bg, rgba(220, 38, 38, 0.10))' : 'transparent',
                    padding: isClosed ? '0.12rem 0.5rem' : '0',
                    borderRadius: isClosed ? '9999px' : '0',
                    border: isClosed ? '1px solid var(--status-closed-border, rgba(220, 38, 38, 0.28))' : 'none'
                  }}>
                    {isClosed ? (
                      <>
                        <AlertCircle size={11} style={{ flexShrink: 0, color: 'var(--status-closed-text, #991b1b)' }} />
                        <span>TUTUP</span>
                      </>
                    ) : (
                      <>
                        <Clock size={11} style={{ flexShrink: 0, opacity: isToday ? 0.9 : 0.45, color: isToday ? 'var(--primary-strong, var(--primary))' : 'var(--text-secondary)' }} />
                        <span>{`${daySched.open} - ${daySched.close} ${data.timezone}`}</span>
                      </>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
