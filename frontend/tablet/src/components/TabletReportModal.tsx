import React, { useState, useMemo } from 'react';
import { 
  ShieldAlert, 
  X, 
  Store, 
  Briefcase, 
  Utensils, 
  Smartphone, 
  Building2, 
  Car,
  PawPrint, 
  Sprout, 
  Package, 
  Check, 
  Mail, 
  ShieldCheck, 
  Send 
} from 'lucide-react';
import { API_BASE } from '../utils/apiClient';
import {
  submitPublicReport,
  resolveLoggedInReporterEmail,
  MAX_REPORT_NOTES_LENGTH,
  MAX_REPORT_EMAIL_LENGTH,
} from '../../../shared/reporting/submitReport';
import { getCatalogReportReasons, getReportingSectorMeta } from '../../../shared/reporting/reportReasons';

function getReportingSectorInfo(targetType: 'store' | 'item', item?: any): { label: string; color: string; icon: any } {
  const meta = getReportingSectorMeta(targetType, item);
  const iconMap = {
    store: Store,
    service: Briefcase,
    food: Utensils,
    digital: Smartphone,
    property: Building2,
    automotive: Car,
    fauna: PawPrint,
    plant: Sprout,
    physical: Package,
  };
  return { label: meta.label, color: meta.color, icon: iconMap[meta.key] || Package };
}

export interface TabletReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  reportData: { type: 'store' | 'item'; item?: any } | null;
  storeSettings: any;
  storeSlug: string;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const TabletReportModal: React.FC<TabletReportModalProps> = ({
  isOpen,
  onClose,
  reportData,
  storeSettings,
  storeSlug,
  onToast
}) => {
  const reasonList = useMemo(() => {
    if (!reportData) return [];
    return getCatalogReportReasons(reportData.type, reportData.item);
  }, [reportData]);

  const [reportReason, setReportReason] = useState<string>(() => reasonList[0]?.id || '');
  const [reportNotes, setReportNotes] = useState<string>('');
  const [reportEmail, setReportEmail] = useState<string>(() => resolveLoggedInReporterEmail());
  const [reportFormError, setReportFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const sectorInfo = useMemo(() => {
    if (!reportData) return { label: 'Profil', color: '#6366f1', icon: Store };
    return getReportingSectorInfo(reportData.type, reportData.item);
  }, [reportData]);

  const SectorIcon = sectorInfo.icon;

  const targetTitle = useMemo(() => {
    if (!reportData) return '';
    return reportData.type === 'store'
      ? (storeSettings?.store_title ? `Katalog ${storeSettings.store_title}` : 'Profil Katalog Toko Ini')
      : (reportData.item?.name || 'Item Katalog');
  }, [reportData, storeSettings]);

  // Set default reason when reportData changes
  const [prevReportSync, setPrevReportSync] = useState({ reportData, reasonList });
  if (prevReportSync.reportData !== reportData || prevReportSync.reasonList !== reasonList) {
    setPrevReportSync({ reportData, reasonList });
    if (reasonList.length > 0) {
      setReportReason(reasonList[0].id);
    }
    setReportNotes('');
    setReportEmail(resolveLoggedInReporterEmail());
    setReportFormError(null);
  }

  if (!isOpen || !reportData) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const currentReasonObj = reasonList.find(r => r.id === reportReason);
    const reasonLabel = currentReasonObj ? currentReasonObj.title : 'Pelanggaran Ketentuan';

    setReportFormError(null);
    setIsSubmitting(true);
    try {
      const result = await submitPublicReport({
        apiBase: API_BASE,
        targetTitle,
        payload: {
          target_type: reportData.type === 'store' ? 'catalog' : 'item',
          store_id: storeSettings?.id || 0,
          store_slug: storeSlug || '',
          store_title: storeSettings?.store_title || 'Katalog Digital',
          product_id: reportData.type === 'item' ? reportData.item?.id : null,
          fauna_id: reportData.type === 'item' ? reportData.item?.id : null,
          item_name: reportData.type === 'item' ? reportData.item?.name : null,
          reason_category: reportReason,
          reason_label: reasonLabel,
          description: reportNotes,
          reporter_email: reportEmail,
        },
      });
      if (result.ok) {
        onClose();
        setReportNotes('');
        setReportEmail(resolveLoggedInReporterEmail());
        onToast(result.message, result.duplicate ? 'info' : 'success');
      } else {
        setReportFormError(result.message);
        onToast(result.message, 'error');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div 
      className="modal-overlay" 
      onClick={() => {
        if (isSubmitting) return;
        onClose();
      }}
      style={{ 
        position: 'fixed',
        inset: 0,
        zIndex: 9999, 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.65)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        padding: '1.25rem'
      }}
    >
      <div 
        className="animate-scale-up catavor-public-modal" 
        data-report-modal="true"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tablet-report-modal-title"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '560px',
          height: 'auto',
          maxHeight: 'min(90vh, 760px)',
          borderRadius: '16px',
          border: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-card)',
          boxShadow: '0 24px 64px -12px rgba(0, 0, 0, 0.28), 0 8px 24px -6px rgba(0, 0, 0, 0.12)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}
      >
        {/* Pinned Fixed Header */}
        <div style={{
          flexShrink: 0,
          padding: '1.2rem 1.5rem',
          borderBottom: '1px solid var(--border-light)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: 'var(--bg-card)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div className="catavor-public-modal-icon" style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              backgroundColor: 'var(--status-closed-bg, rgba(220, 38, 38, 0.10))',
              border: '1px solid var(--status-closed-border, rgba(220, 38, 38, 0.28))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--status-closed-text, #991b1b)',
              flexShrink: 0
            }}>
              <ShieldAlert size={20} />
            </div>
            <div>
              <h3 id="tablet-report-modal-title" style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.01em' }}>
                {reportData.type === 'store' ? 'Laporkan Profil Katalog' : 'Laporkan Item Katalog'}
              </h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0.15rem 0 0 0' }}>
                Pilih alasan pelanggaran yang paling relevan untuk ditinjau Tim Kepatuhan
              </p>
            </div>
          </div>

          <button 
            type="button" 
            disabled={isSubmitting}
            onClick={() => {
              if (isSubmitting) return;
              onClose();
            }}
            aria-label="Tutup dialog laporan"
            className="catavor-public-modal-control"
            style={{
              minWidth: '46px',
              minHeight: '46px',
              borderRadius: '10px',
              border: '1px solid var(--border-light)',
              background: 'var(--bg-card-hover)',
              color: 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: isSubmitting ? 'not-allowed' : 'pointer',
              opacity: isSubmitting ? 0.5 : 1,
              transition: 'all 0.15s ease',
              flexShrink: 0
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div 
          className="modal-content-scroll"
          style={{
            flex: 1,
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
            padding: '1.25rem 1.5rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.25rem'
          }}
        >
          {/* Target Entity Summary Card */}
          <div className="catavor-public-modal-card" style={{
            padding: '0.75rem 0.95rem',
            backgroundColor: 'var(--bg-card-hover)',
            borderRadius: '10px',
            border: '1px solid var(--border-light)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem'
          }}>
            {reportData.type === 'item' ? (
              <div className="catavor-public-modal-icon" style={{
                width: '44px',
                height: '44px',
                borderRadius: '8px',
                overflow: 'hidden',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-light)',
                flexShrink: 0
              }}>
                <img 
                  src={reportData.item?.image_url || '/placeholder.png'} 
                  alt={reportData.item?.name || ''} 
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
            ) : (
              <div className="catavor-public-modal-icon" style={{
                width: '44px',
                height: '44px',
                borderRadius: '8px',
                backgroundColor: 'var(--primary-glow)',
                border: '1px solid var(--border-hover)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--primary-strong, var(--primary))',
                flexShrink: 0
              }}>
                <Store size={22} />
              </div>
            )}

            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.15rem' }}>
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.03em',
                  padding: '2px 8px',
                  borderRadius: '4px',
                  backgroundColor: 'var(--status-closed-bg, rgba(220, 38, 38, 0.10))',
                  color: 'var(--status-closed-text, #991b1b)'
                }}>
                  <SectorIcon size={12} />
                  <span>{sectorInfo.label}</span>
                </span>
                {reportData.item?.class && (
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                    • {reportData.item.class}
                  </span>
                )}
              </div>
              <div style={{
                fontSize: '0.9rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}>
                {targetTitle}
              </div>
            </div>
          </div>

          {/* Section: Alasan Pelaporan */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.55rem' }}>
              <span style={{
                fontSize: '0.78rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
                textTransform: 'uppercase',
                letterSpacing: '0.04em'
              }}>
                Alasan Pelaporan *
              </span>
              <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                Disesuaikan untuk {sectorInfo.label}
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {reasonList.map((reason) => {
                const isSelected = reportReason === reason.id;
                return (
                  <div
                    key={reason.id}
                    role="radio"
                    aria-checked={isSelected}
                    tabIndex={0}
                    className="catavor-public-modal-control"
                    onClick={() => setReportReason(reason.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setReportReason(reason.id);
                      }
                    }}
                    style={{
                      minHeight: '46px',
                      padding: '0.85rem 1rem',
                      borderRadius: '10px',
                      border: isSelected ? '1.5px solid var(--status-closed-border, #b91c1c)' : '1px solid var(--border-light)',
                      backgroundColor: isSelected ? 'var(--status-closed-bg, rgba(220, 38, 38, 0.10))' : 'var(--bg-card)',
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: '0.85rem',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      boxShadow: isSelected ? '0 2px 8px rgba(185, 28, 28, 0.12)' : 'none'
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        fontSize: '0.86rem',
                        fontWeight: 600,
                        color: isSelected ? 'var(--status-closed-text, #991b1b)' : 'var(--text-primary)',
                        lineHeight: 1.35
                      }}>
                        {reason.title}
                      </div>
                      <div style={{
                        fontSize: '0.75rem',
                        color: 'var(--text-secondary)',
                        marginTop: '0.2rem',
                        lineHeight: 1.35
                      }}>
                        {reason.desc}
                      </div>
                    </div>

                    <div style={{
                      width: '20px',
                      height: '20px',
                      borderRadius: '50%',
                      border: isSelected ? 'none' : '1.5px solid var(--border-focus, #94a3b8)',
                      backgroundColor: isSelected ? '#b91c1c' : 'transparent',
                      color: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      marginTop: '2px',
                      transition: 'all 0.15s ease'
                    }}>
                      {isSelected && <Check size={12} strokeWidth={3.5} color="#ffffff" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section: Keterangan Tambahan */}
          <div>
            <label htmlFor="tablet-report-notes" style={{
              fontSize: '0.78rem',
              fontWeight: 700,
              color: 'var(--text-primary)',
              display: 'block',
              marginBottom: '0.45rem',
              textTransform: 'uppercase',
              letterSpacing: '0.04em'
            }}>
              Keterangan Tambahan (Opsional)
            </label>
            <textarea
              id="tablet-report-notes"
              className="catavor-public-modal-control"
              placeholder="Jelaskan rincian atau bukti pelanggaran yang Anda temukan untuk mempermudah investigasi..."
              value={reportNotes}
              maxLength={MAX_REPORT_NOTES_LENGTH}
              onChange={(e) => {
                setReportNotes(e.target.value);
                if (reportFormError) setReportFormError(null);
              }}
              rows={3}
              style={{
                width: '100%',
                padding: '0.75rem',
                borderRadius: '8px',
                border: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-deep, var(--bg-card))',
                color: 'var(--text-primary)',
                resize: 'none',
                fontSize: '0.84rem',
                fontFamily: 'inherit',
                outline: 'none',
                boxSizing: 'border-box',
                transition: 'border-color 0.15s ease'
              }}
              onFocus={e => e.currentTarget.style.borderColor = 'var(--primary)'}
              onBlur={e => e.currentTarget.style.borderColor = 'var(--border-light)'}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.3rem', fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
              {reportNotes.length}/{MAX_REPORT_NOTES_LENGTH} karakter
            </div>
          </div>

          {/* Section: Email Pelapor */}
          <div>
            <label htmlFor="tablet-report-email" style={{
              fontSize: '0.78rem',
              fontWeight: 700,
              color: 'var(--text-primary)',
              display: 'block',
              marginBottom: '0.45rem',
              textTransform: 'uppercase',
              letterSpacing: '0.04em'
            }}>
              Email Pelapor (Opsional)
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="tablet-report-email"
                type="email"
                className="catavor-public-modal-control"
                placeholder="email@anda.com"
                value={reportEmail}
                maxLength={MAX_REPORT_EMAIL_LENGTH}
                onChange={(e) => {
                  setReportEmail(e.target.value);
                  if (reportFormError) setReportFormError(null);
                }}
                style={{
                  width: '100%',
                  minHeight: '46px',
                  padding: '0.65rem 0.75rem 0.65rem 2.4rem',
                  borderRadius: '8px',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-deep, var(--bg-card))',
                  color: 'var(--text-primary)',
                  fontSize: '0.84rem',
                  fontFamily: 'inherit',
                  outline: 'none',
                  boxSizing: 'border-box',
                  transition: 'border-color 0.15s ease'
                }}
                onFocus={e => e.currentTarget.style.borderColor = 'var(--primary)'}
                onBlur={e => e.currentTarget.style.borderColor = 'var(--border-light)'}
              />
              <Mail size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            </div>
            <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', margin: '0.35rem 0 0 0' }}>
              Digunakan tim kepatuhan untuk mengirimkan notifikasi status tindak lanjut penanganan laporan.
            </p>
          </div>

          {reportFormError && (
            <div
              role="alert"
              className="catavor-public-modal-control"
              style={{
                padding: '0.75rem 0.9rem',
                borderRadius: '8px',
                backgroundColor: 'var(--status-closed-bg, rgba(220, 38, 38, 0.10))',
                border: '1px solid var(--status-closed-border, rgba(220, 38, 38, 0.28))',
                color: 'var(--status-closed-text, #991b1b)',
                fontSize: '0.78rem',
                fontWeight: 600,
                lineHeight: 1.4
              }}
            >
              {reportFormError}
            </div>
          )}
        </div>

        {/* Pinned Sticky Footer */}
        <div style={{
          flexShrink: 0,
          padding: '1rem 1.5rem',
          borderTop: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-card)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
            <ShieldCheck size={16} style={{ color: 'var(--status-open-text, #065f46)', flexShrink: 0 }} />
            <span>Laporan dijamin kerahasiaannya dan ditinjau secara objektif oleh Tim Kepatuhan.</span>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button
              type="button"
              className="catavor-public-modal-control"
              onClick={onClose}
              disabled={isSubmitting}
              style={{
                flex: 1,
                minHeight: '46px',
                padding: '0 1rem',
                fontSize: '0.86rem',
                fontWeight: 600,
                borderRadius: '8px',
                border: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-card-hover)',
                color: 'var(--text-primary)',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              Batal
            </button>

            <button
              type="button"
              className="catavor-public-modal-control"
              disabled={isSubmitting}
              onClick={handleSubmit}
              style={{
                flex: 2,
                minHeight: '46px',
                padding: '0 1.25rem',
                fontSize: '0.88rem',
                fontWeight: 700,
                borderRadius: '8px',
                backgroundColor: '#b91c1c',
                color: '#ffffff',
                border: 'none',
                boxShadow: '0 2px 10px rgba(185, 28, 28, 0.28)',
                cursor: isSubmitting ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.45rem',
                transition: 'all 0.15s ease'
              }}
            >
              <Send size={15} />
              <span>{isSubmitting ? 'Mengirim...' : 'Kirim Laporan'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TabletReportModal;

