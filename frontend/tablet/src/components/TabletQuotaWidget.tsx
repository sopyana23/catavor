import React from 'react';
import { Archive, Check, Clock, Crown, HardDrive, Package, Settings2, Sparkles } from 'lucide-react';
import type { StoreQuotaData } from './TabletSubscriptionModal';

export const TabletQuotaWidget: React.FC<{
  quota: StoreQuotaData | null;
  onOpenUpgrade: () => void;
  isNavExpanded?: boolean;
}> = ({ quota, onOpenUpgrade, isNavExpanded = false }) => {
  const isFree = !quota || quota.plan?.code === 'free';
  const hasPendingOrder = Boolean(
    quota?.pending_order &&
    ['pending', 'pending_verification'].includes(String(quota.pending_order.payment_status || '').toLowerCase())
  );
  const rawPlanName = quota?.plan?.name || (isFree ? 'Gratis Terbatas' : 'Paket Toko');
  // Adaptive plan title: when sidebar is expanded, masterPane is narrower, so use concise "Gratis" to prevent any clipping
  const planName = (isNavExpanded && isFree) ? 'Gratis' : rawPlanName;

  const isUnlimited = quota?.max_items === -1;
  const activeItems = quota?.active_items_count ?? 0;
  const maxItems = quota?.max_items ?? 15;
  const itemsUsagePercent = isUnlimited ? 0 : Math.min(quota?.items_usage_percent ?? (maxItems > 0 ? (activeItems / maxItems) * 100 : 0), 100);
  const storageUsed = quota?.storage_used_bytes ?? 0;
  const storageLimit = quota?.storage_limit_bytes ?? (50 * 1024 * 1024);
  const storageUsagePercent = Math.min(quota?.storage_usage_percent ?? (storageLimit > 0 ? (storageUsed / storageLimit) * 100 : 0), 100);

  const isItemsOverLimit = Boolean(quota?.is_items_over_limit || (!isUnlimited && activeItems > maxItems));
  const isStorageOverLimit = Boolean(quota?.is_storage_over_limit || (storageLimit > 0 && storageUsed > storageLimit));
  const showFupWarning = Boolean(isStorageOverLimit || storageUsagePercent >= 90);
  const maxImagesPerItem = Math.max(1, Number(quota?.plan?.max_images_per_item || 10));

  return (
    <div style={{
      margin: '0.85rem 0.85rem 0.5rem 0.85rem',
      padding: '0.85rem 1rem',
      backgroundColor: 'var(--bg-card)',
      borderRadius: '0.85rem',
      border: '1px solid var(--border-light)',
      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
      display: 'flex',
      flexDirection: 'column',
      gap: '0.75rem'
    }}>
      {/* Top Row: Plan & Upgrade Button */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0, flex: 1 }}>
          <div style={{
            width: '28px',
            height: '28px',
            borderRadius: '0.45rem',
            background: isFree ? 'rgba(245, 158, 11, 0.12)' : 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: isFree ? '#f59e0b' : '#ffffff',
            flexShrink: 0
          }}>
            <Crown size={15} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', minWidth: 0, flexWrap: 'nowrap' }}>
            <span style={{
              fontSize: '0.85rem',
              fontWeight: 800,
              color: 'var(--text-primary)',
              whiteSpace: 'nowrap'
            }}>
              {planName}
            </span>
            {quota?.plan?.has_verified_badge && (
              <span
                title="Merchant Terverifikasi Resmi"
                style={{
                  fontSize: '0.62rem',
                  fontWeight: 800,
                  padding: '2px 6px',
                  borderRadius: '4px',
                  background: '#3b82f6',
                  color: '#fff',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px',
                  flexShrink: 0
                }}
              >
                <Check size={10} strokeWidth={3} />
                {!isNavExpanded && <span>Resmi</span>}
              </span>
            )}
            {!isFree && quota?.days_remaining !== undefined && quota.days_remaining > 0 && (
              <span
                title={`Sisa masa aktif: ${quota.days_remaining} hari`}
                style={{
                  fontSize: '0.62rem',
                  fontWeight: 700,
                  padding: '1px 5px',
                  borderRadius: '4px',
                  backgroundColor: 'rgba(245, 158, 11, 0.12)',
                  color: 'var(--status-warning-text, #92400e)',
                  flexShrink: 0,
                  whiteSpace: 'nowrap'
                }}
              >
                {quota.days_remaining}h
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenUpgrade}
          title={hasPendingOrder ? 'Lihat Status Tagihan Langganan' : (isFree ? 'Upgrade ke Paket Pro' : 'Kelola Paket Langganan')}
          style={{
            minHeight: '44px',
            padding: '0.45rem 0.85rem',
            borderRadius: '0.5rem',
            border: hasPendingOrder ? '1px solid rgba(217,119,6,0.45)' : (isFree ? 'none' : '1px solid var(--border-light)'),
            backgroundColor: hasPendingOrder ? 'rgba(217,119,6,0.12)' : (isFree ? 'var(--primary)' : 'var(--bg-deep)'),
            color: hasPendingOrder ? 'var(--status-warning-text, #92400e)' : (isFree ? 'var(--on-primary, #ffffff)' : 'var(--text-primary)'),
            fontSize: '0.74rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            flexShrink: 0,
            boxShadow: (!hasPendingOrder && isFree) ? '0 2px 6px var(--primary-glow)' : 'none',
            transition: 'all 0.15s ease'
          }}
        >
          {hasPendingOrder ? (
            <>
              <Clock size={13} style={{ flexShrink: 0 }} />
              <span>Cek Status Tagihan</span>
            </>
          ) : isFree ? (
            <>
              <Sparkles size={13} style={{ flexShrink: 0 }} />
              <span>Upgrade ke Pro</span>
            </>
          ) : (
            <>
              <Settings2 size={13} style={{ flexShrink: 0 }} />
              <span>Kelola Paket</span>
            </>
          )}
        </button>
      </div>

      {quota?.next_plan && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.35rem',
          fontSize: '0.7rem',
          color: 'var(--status-warning-text, #92400e)',
          backgroundColor: 'rgba(245, 158, 11, 0.1)',
          border: '1px solid rgba(245, 158, 11, 0.25)',
          padding: '0.3rem 0.55rem',
          borderRadius: '0.45rem'
        }}>
          <Clock size={12} style={{ flexShrink: 0 }} />
          <span>Jadwal downgrade aktif: <strong>{quota.next_plan.name}</strong></span>
        </div>
      )}

      {/* Focused Progress Indicator: Active Items Quota + WebP Note */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.28rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: '0.74rem' }}>
            <span style={{ color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.28rem', fontWeight: 600 }}>
              <Package size={12} style={{ color: 'var(--primary)', flexShrink: 0 }} /> Kuota Item Aktif
            </span>
            <span style={{ fontWeight: 800, color: 'var(--text-primary)', fontSize: '0.76rem' }}>
              {activeItems.toLocaleString('id-ID')} / {isUnlimited ? '∞' : `${maxItems.toLocaleString('id-ID')} Item`}
            </span>
          </div>
          <div style={{ height: '5px', borderRadius: '3px', backgroundColor: 'var(--border-light)', overflow: 'hidden' }}>
            <div style={{
              height: '100%',
              width: isUnlimited ? '100%' : `${itemsUsagePercent}%`,
              backgroundColor: isItemsOverLimit ? '#ef4444' : itemsUsagePercent > 80 ? '#f59e0b' : 'var(--primary)',
              borderRadius: '3px',
              transition: 'width 0.3s ease'
            }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', fontSize: '0.67rem', color: 'var(--text-secondary)', marginTop: '0.08rem' }}>
            <span>{`Hingga ${maxImagesPerItem} foto HD/item · WebP otomatis`}</span>
            {Boolean(quota?.archived_items_count && quota.archived_items_count > 0) && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', color: 'var(--status-warning-text, #92400e)', fontWeight: 700 }}>
                <Archive size={10} />
                <span>{quota?.archived_items_count} Diarsipkan</span>
              </span>
            )}
          </div>
        </div>

        {showFupWarning && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.35rem',
            padding: '0.35rem 0.55rem',
            borderRadius: '0.45rem',
            backgroundColor: isStorageOverLimit ? 'rgba(239, 68, 68, 0.1)' : 'rgba(245, 158, 11, 0.1)',
            border: `1px solid ${isStorageOverLimit ? 'rgba(239, 68, 68, 0.32)' : 'rgba(245, 158, 11, 0.32)'}`,
            color: isStorageOverLimit ? 'var(--status-danger-text, #b91c1c)' : 'var(--status-warning-text, #92400e)',
            fontSize: '0.67rem',
            fontWeight: 700,
          }}>
            <HardDrive size={11} style={{ flexShrink: 0 }} />
            <span>{isStorageOverLimit ? 'Batas wajar media tercapai' : 'Media mendekati batas wajar'}</span>
          </div>
        )}
      </div>
    </div>
  );
};

