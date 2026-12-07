import React from 'react';
import { Archive, Crown, Settings2, Sparkles } from 'lucide-react';
import type { DynamicSubscriptionPlan } from '../../../shared/subscription/planHelpers';

export const resolveProofImageUrl = (order: any, _token?: string | null): string => {
  if (!order) return '';
  const raw = (order.payment_proof_url || order.proof_url || '').trim();
  const identifier = order.id || order.order_number;
  if (identifier && (raw || order._isHydrating)) {
    return `/api/subscription/orders/${encodeURIComponent(String(identifier))}/proof`;
  }
  if (raw && (raw.startsWith('blob:') || raw.startsWith('data:image/'))) {
    return raw;
  }
  return '';
};

export interface SubscriptionPlanData extends DynamicSubscriptionPlan {
  id: number;
  badge_label: string;
  description: string;
  price_annual: number;
  sort_order?: number;
}

export interface StoreQuotaData {
  store_id: number;
  store_slug: string;
  store_title: string;
  plan: SubscriptionPlanData;
  next_plan?: SubscriptionPlanData | null;
  plan_status: string;
  plan_expires_at?: string | null;
  grace_period_until?: string | null;
  days_remaining: number;
  is_in_grace_period: boolean;
  remaining_credit_amount?: number;
  pending_order?: any;
  active_items_count: number;
  archived_items_count: number;
  max_items: number;
  storage_used_bytes: number;
  storage_limit_bytes: number;
  storage_usage_percent: number;
  items_usage_percent: number;
  is_storage_over_limit: boolean;
  is_items_over_limit: boolean;
  custom_domain?: string | null;
  custom_domain_status: string;
  // Compatibility aliases
  plan_name?: string;
  max_active_products?: number;
  active_products_count?: number;
  archived_products_count?: number;
  max_images_per_product?: number;
}

export interface SubscriptionPageProps {
  quota?: StoreQuotaData | null;
  currentQuota?: StoreQuotaData | null;
  plans: SubscriptionPlanData[];
  settings?: any;
  onUpgradeOrRenew?: (planCode: string, durationMonths: number) => Promise<void>;
  onScheduleDowngrade?: (planCode: string) => Promise<void>;
  onUpdateDomain?: (domain: string) => Promise<void>;
  onSuccessUpgrade?: () => void;
  onBack?: () => void;
  onOpenHelp?: () => void;
  activeView?: 'plans' | 'checkout' | 'downgrade_confirm' | 'orders';
  onViewChange?: (view: 'plans' | 'checkout' | 'downgrade_confirm' | 'orders') => void;
  apiBase?: string;
  token?: string | null;
  isLoading?: boolean;
  initialOrders?: any[];
  initialSelectedOrder?: any;
  initialProofUrl?: string | null;
}

export interface SubscriptionModalProps extends SubscriptionPageProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export const getPlanLevel = (code?: string): number => {
  if (code === 'pro_business') return 3;
  if (code === 'pro_starter') return 2;
  return 1;
};

export const MobileQuotaWidget: React.FC<{
  quota: StoreQuotaData | null;
  onOpenUpgrade: () => void;
}> = ({ quota, onOpenUpgrade }) => {
  if (!quota) return null;

  const planName = quota.plan?.name || 'Gratis Terbatas';
  const isFree = quota.plan?.code === 'free';
  const isUnlimited = quota.max_items === -1;
  const maxImagesPerItem = Math.max(1, Number(quota.plan?.max_images_per_item || 10));
  const showFupWarning = Boolean(quota.is_storage_over_limit || (quota.storage_usage_percent ?? 0) >= 90);

  return (
    <div style={{
      padding: '0.85rem 1.05rem',
      borderRadius: '0.85rem',
      background: 'var(--card-bg, var(--bg-card, rgba(255, 255, 255, 0.03)))',
      border: '1px solid var(--border-light)',
      boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
      display: 'flex',
      flexDirection: 'column',
      gap: '0.75rem',
      margin: '0 0 0.5rem 0'
    }}>
      {/* Top row: Plan Identity & CTA Button */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
          <div style={{
            width: '26px',
            height: '26px',
            borderRadius: '6px',
            background: isFree ? 'var(--primary-glow)' : 'rgba(245, 158, 11, 0.15)',
            border: isFree ? '1px solid var(--border-light)' : '1px solid rgba(245, 158, 11, 0.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: isFree ? 'var(--primary)' : '#f59e0b',
            flexShrink: 0
          }}>
            <Crown size={14} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', minWidth: 0 }}>
            <strong style={{ fontSize: '0.88rem', color: 'var(--text-primary)', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {planName}
            </strong>
            {quota.plan?.has_verified_badge && (
              <span style={{
                fontSize: '0.58rem',
                fontWeight: 900,
                padding: '1px 5px',
                borderRadius: '3px',
                background: 'var(--primary)',
                color: '#ffffff',
                lineHeight: 1.3,
                flexShrink: 0
              }}>
                PRO
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenUpgrade}
          className={isFree ? "btn-primary" : "btn-secondary"}
          style={{
            padding: '0.35rem 0.75rem',
            borderRadius: '0.45rem',
            fontSize: '0.74rem',
            fontWeight: 800,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.3rem',
            flexShrink: 0,
            whiteSpace: 'nowrap'
          }}
        >
          {isFree ? (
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

      {/* Focused Quota Metric: Active Items + Automatic WebP Optimization */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: '0.75rem', gap: '0.35rem' }}>
            <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Kuota Item Aktif</span>
            <div style={{ display: 'inline-flex', alignItems: 'baseline', gap: '2px', flexShrink: 0 }}>
              <strong style={{ color: 'var(--text-primary)', fontSize: '0.84rem', fontWeight: 800 }}>
                {quota.active_items_count.toLocaleString('id-ID')}
              </strong>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', fontWeight: 600 }}>
                / {isUnlimited ? '∞' : `${quota.max_items.toLocaleString('id-ID')} Item`}
              </span>
            </div>
          </div>
          <div style={{ height: '5px', borderRadius: '3px', background: 'var(--border-light, rgba(0,0,0,0.06))', overflow: 'hidden' }}>
            {isUnlimited ? (
              <div style={{
                height: '100%',
                width: '100%',
                background: 'var(--primary)',
                borderRadius: '3px',
                opacity: 0.85
              }} />
            ) : (
              <div style={{
                height: '100%',
                width: `${Math.min(quota.items_usage_percent, 100)}%`,
                background: quota.is_items_over_limit ? '#ef4444' : quota.items_usage_percent > 85 ? '#f59e0b' : 'var(--primary)',
                borderRadius: '3px',
                transition: 'width 0.3s ease'
              }} />
            )}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', fontSize: '0.67rem', color: 'var(--text-secondary)', marginTop: '0.08rem' }}>
            <span>Hingga {maxImagesPerItem} foto HD/item · WebP otomatis</span>
            {quota.archived_items_count > 0 && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', color: '#f59e0b', fontWeight: 700 }}>
                <Archive size={9} strokeWidth={2.4} />
                <span>{quota.archived_items_count} Diarsipkan</span>
              </span>
            )}
          </div>
        </div>

        {showFupWarning && (
          <div style={{
            padding: '0.4rem 0.6rem',
            borderRadius: '0.5rem',
            background: quota.is_storage_over_limit ? 'rgba(239, 68, 68, 0.1)' : 'rgba(245, 158, 11, 0.1)',
            border: `1px solid ${quota.is_storage_over_limit ? 'rgba(239, 68, 68, 0.32)' : 'rgba(245, 158, 11, 0.32)'}`,
            color: quota.is_storage_over_limit ? '#ef4444' : '#b45309',
            fontSize: '0.68rem',
            fontWeight: 700,
          }}>
            {quota.is_storage_over_limit
              ? 'Batas wajar media tercapai. Hapus foto lama tidak terpakai atau upgrade paket.'
              : 'Penggunaan media mendekati batas wajar. Hapus foto lama atau upgrade paket.'}
          </div>
        )}
      </div>
    </div>
  );
};

